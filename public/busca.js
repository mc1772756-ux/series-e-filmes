// Busca por descrição: funções puras, usadas pelo app, pelo robô e pelos testes.
import { normalize, COUNTRIES, genreLabel } from './lib.js';
import { countryName } from './details.js';
import {
  STOP,
  CONCEPTS,
  SIMILAR,
  COUNTRY_WORDS,
  hintsOf,
} from './busca-palavras.js';

// O robô e o celular precisam usar o mesmo modelo para os vetores combinarem.
export const MODEL = 'Xenova/multilingual-e5-small';
export const DTYPE = 'q8';
export const DIMS = 384;
export const LIBRARY =
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

// Radical simples: tira terminação de verbo, plural e a vogal final, o bastante
// para "médicas" achar "médico" e "investigando" achar "investigar".
export function stem(word) {
  let w = word;
  if (w.length > 6)
    w = w.replace(/(ando|endo|indo|aram|eram|iram|ou|am|ar|er|ir)$/, '');
  if (w.length > 4)
    w = w
      .replace(/(oes|aes)$/, 'ao')
      .replace(/ais$/, 'al')
      .replace(/eis$/, 'el')
      .replace(/ns$/, 'm');
  if (w.length > 3) w = w.replace(/([rz])es$/, '$1').replace(/s$/, '');
  if (w.length > 4) w = w.replace(/[aeo]$/, '');
  return w;
}

// As mesmas palavras se repetem em milhares de sinopses: cada uma é reduzida uma vez só.
const reduced = new Map();
function reduce(word) {
  let found = reduced.get(word);
  if (found === undefined) {
    found =
      STOP.has(word) || STOP.has(word.replace(/s$/, '')) ? '' : stem(word);
    reduced.set(word, found);
  }
  return found;
}

const words = (text) =>
  normalize(text)
    .split(/[^a-z0-9]+/)
    .map(reduce)
    .filter(Boolean);

// Expressões pela primeira palavra: o texto é percorrido uma vez, sem testar cada expressão nele.
const PHRASES = new Map();
CONCEPTS.forEach((line, concept) => {
  for (const phrase of line.split(',')) {
    const [first, ...rest] = words(phrase);
    if (!first) continue;
    if (!PHRASES.has(first)) PHRASES.set(first, []);
    PHRASES.get(first).push({ concept, rest });
  }
});

function terms(text) {
  const list = words(text);
  const concepts = new Set();
  for (let i = 0; i < list.length; i++) {
    for (const { concept, rest } of PHRASES.get(list[i]) ?? []) {
      if (rest.every((w, k) => list[i + 1 + k] === w)) concepts.add(concept);
    }
  }
  for (const concept of concepts) list.push(`#${concept}`);
  return list;
}

// O índice é invertido: cada termo guarda em que títulos aparece e quantas vezes,
// em pares [posição do título, vezes].
export const emptyIndex = () => ({
  docs: [],
  terms: new Map(),
  // Palavras já vistas, achadas pela soma das letras (ver `split`).
  slots: new Int32Array(1 << 17),
  words: [],
  length: 0,
  average: 0,
});

function entryOf(terms, term) {
  let entry = terms.get(term);
  if (!entry) {
    entry = { postings: [], doc: -1, count: 0 };
    terms.set(term, entry);
  }
  return entry;
}

// O que cada caractere vira depois de `normalize`: a letra ou o número sem
// acento, o fim da palavra, ou nada (acento solto).
const SEPARATOR = 1;
const MARK = 2;
const FOLD = new Uint8Array(1 << 16);
function fold(code) {
  const found = normalize(`a${String.fromCharCode(code)}a`).slice(1, -1);
  if (!found) return (FOLD[code] = MARK);
  return (FOLD[code] = /^[a-z0-9]$/.test(found)
    ? found.charCodeAt(0)
    : SEPARATOR);
}

let letters = new Uint8Array(64);

function same(text, length) {
  if (text.length !== length) return false;
  for (let i = 0; i < length; i++)
    if (text.charCodeAt(i) !== letters[i]) return false;
  return true;
}

function place(slots, hash) {
  let slot = (hash ^ (hash >>> 15)) & (slots.length - 1);
  while (slots[slot]) slot = (slot + 1) & (slots.length - 1);
  return slot;
}

// A palavra em `letters`. Cada uma é reduzida e vira texto só na primeira vez.
function wordOf(index, length, hash) {
  const { slots, words } = index;
  const mask = slots.length - 1;
  let slot = (hash ^ (hash >>> 15)) & mask;
  for (; slots[slot]; slot = (slot + 1) & mask) {
    const word = words[slots[slot] - 1];
    if (word.hash === hash && same(word.text, length)) return word.found;
  }
  // Uma a uma: espalhar uma "palavra" enorme estouraria a pilha.
  let text = '';
  for (let i = 0; i < length; i++) text += String.fromCharCode(letters[i]);
  const term = reduce(text);
  const found = term && {
    term,
    entry: entryOf(index.terms, term),
    phrases: PHRASES.get(term),
  };
  slots[slot] = words.push({ text, hash, found });
  if (words.length * 2 > slots.length) {
    index.slots = new Int32Array(slots.length * 2);
    words.forEach((w, i) => (index.slots[place(index.slots, w.hash)] = i + 1));
  }
  return found;
}

// O mesmo que `words`, numa passada só e sem criar um texto por palavra: era a
// parte mais demorada da primeira busca no celular.
function split(index, text, list) {
  let length = 0;
  let hash = 0;
  for (let i = 0; i <= text.length; i++) {
    const code = i < text.length ? text.charCodeAt(i) : 32;
    const letter = FOLD[code] || fold(code);
    if (letter > MARK) {
      if (length === letters.length) {
        const bigger = new Uint8Array(length * 2);
        bigger.set(letters);
        letters = bigger;
      }
      letters[length++] = letter;
      hash = Math.imul(hash ^ letter, 16777619);
    } else if (letter === SEPARATOR && length) {
      const found = wordOf(index, length, hash);
      if (found) list.push(found);
      length = hash = 0;
    }
  }
}

// details[id] = { o: sinopse }; os temas já vêm em cada série do catálogo.
// `tagsOf(show)` devolve os nomes das etiquetas de clima e tema do título.
// Pode ser chamada várias vezes, com um pedaço do catálogo de cada vez.
export function addToIndex(index, shows, details = {}, tagsOf = () => []) {
  const list = [];
  const present = [];
  const concepts = new Set();
  for (const show of shows) {
    const extra = details[show.id] ?? {};
    const text = [
      show.title,
      show.englishTitle,
      ...(show.genres ?? []).map(genreLabel),
      COUNTRY_WORDS[show.country] ?? countryName(show.country),
      extra.o,
      (show.themes ?? []).join(', '),
      tagsOf(show).join(', '),
    ]
      .filter(Boolean)
      .join('. ');
    list.length = present.length = 0;
    concepts.clear();
    split(index, text, list);
    const doc = index.docs.length;
    const count = (entry) => {
      if (entry.doc !== doc) {
        entry.doc = doc;
        entry.count = 0;
        present.push(entry);
      }
      entry.count++;
    };
    for (let i = 0; i < list.length; i++) {
      count(list[i].entry);
      for (const { concept, rest } of list[i].phrases ?? []) {
        if (rest.every((w, k) => list[i + 1 + k]?.term === w))
          concepts.add(concept);
      }
    }
    for (const concept of concepts) count(entryOf(index.terms, `#${concept}`));
    for (const entry of present) entry.postings.push(doc, entry.count);
    const length = list.length + concepts.size;
    index.docs.push({ id: show.id, show, length });
    index.length += length;
  }
  index.average = index.length / (index.docs.length || 1);
  return index;
}

export const buildIndex = (shows, details, tagsOf) =>
  addToIndex(emptyIndex(), shows, details, tagsOf);

// Ajustes medidos com as frases de ferramentas/busca.
const K1 = 0.9;
const B = 0.4;
const CONCEPT_WEIGHT = 1.5;
const SIMILAR_WEIGHT = 0.3;
const PREFIX_WEIGHT = 0.3;
const PREFIX = 5;
const MISSED_HINT = 0.5;
const POPULARITY = 0.3;

const similar = new Map();
for (const line of SIMILAR) {
  const group = [...new Set(words(line))];
  for (const word of group)
    similar.set(word, [
      ...(similar.get(word) ?? []),
      ...group.filter((other) => other !== word),
    ]);
}

// Palavras do índice com o mesmo começo ("investig"), montadas uma vez.
function prefixes(index) {
  if (!index.prefixes) {
    index.prefixes = new Map();
    for (const term of index.terms.keys()) {
      if (term.length < PREFIX) continue;
      const key = term.slice(0, PREFIX);
      if (!index.prefixes.has(key)) index.prefixes.set(key, []);
      index.prefixes.get(key).push(term);
    }
  }
  return index.prefixes;
}

// Cada palavra da frase, com as parecidas que também contam e o peso de cada.
function expand(index, term) {
  const rarity = (t) => {
    const df = (index.terms.get(t)?.postings.length ?? 0) / 2;
    return Math.log(1 + (index.docs.length - df + 0.5) / (df + 0.5));
  };
  const found = new Map();
  const add = (t, weight) => {
    if (!index.terms.has(t) || found.get(t)?.weight >= weight) return;
    // Uma parecida rara não pode valer mais que a palavra digitada.
    const value = weight * Math.min(rarity(t), rarity(term));
    found.set(t, { term: t, weight, value });
  };
  add(term, 1);
  for (const t of similar.get(term) ?? []) add(t, SIMILAR_WEIGHT);
  if (term.length >= PREFIX)
    for (const t of (prefixes(index).get(term.slice(0, PREFIX)) ?? []).slice(
      0,
      12,
    ))
      add(t, PREFIX_WEIGHT);
  return {
    alternatives: [...found.values()],
    // Quanto a palavra pesa para saber se o título atende a frase toda.
    cover: Math.min(rarity(term), 8),
    boost: term[0] === '#' ? CONCEPT_WEIGHT : 1,
  };
}

// Pontuação BM25, com bônus para quem atende mais partes da descrição, para o
// tipo de título pedido e, de leve, para os mais conhecidos.
export function searchText(index, query) {
  const wanted = [...new Set(terms(query))].map((t) => expand(index, t));
  if (!wanted.length) return [];
  // Palavra que nenhum título tem não pode pesar contra todos.
  const total = wanted.reduce(
    (sum, w) => sum + (w.alternatives.length ? w.cover : 0),
    0,
  );
  const hints = hintsOf(query);
  const size = index.docs.length;
  const scores = new Float64Array(size);
  const covered = new Float64Array(size);
  // Melhor palavra de cada título para a parte da frase em andamento.
  const best = new Float64Array(size);
  const weight = new Float64Array(size);
  const matched = [];
  for (const { alternatives, cover, boost } of wanted) {
    matched.length = 0;
    for (const option of alternatives) {
      const { postings } = index.terms.get(option.term);
      for (let i = 0; i < postings.length; i += 2) {
        const doc = postings[i];
        const n = postings[i + 1];
        const norm =
          K1 * (1 - B + (B * index.docs[doc].length) / index.average);
        const value = (option.value * (n * (K1 + 1))) / (n + norm);
        if (value > best[doc]) {
          if (!best[doc]) matched.push(doc);
          best[doc] = value;
          weight[doc] = option.weight;
        }
      }
    }
    for (const doc of matched) {
      scores[doc] += best[doc] * boost;
      covered[doc] +=
        weight[doc] === 1 ? cover : cover * Math.min(1, weight[doc] * 2);
      best[doc] = 0;
    }
  }
  const found = [];
  for (let i = 0; i < size; i++) {
    if (!covered[i]) continue;
    const { id, show } = index.docs[i];
    let score = scores[i] * (0.05 + (covered[i] / total) ** 1.6);
    for (const fits of hints) if (!fits(show)) score *= MISSED_HINT;
    score *= 1 + (POPULARITY * Math.log1p(show.popularity || 0)) / 8;
    found.push({ id, score });
  }
  return found.sort((a, b) => b.score - a.score);
}

// Texto que o modelo de IA lê para cada série.
export function passageText(show, extra = {}) {
  const genres = (show.genres ?? []).join(', ');
  return `passage: ${show.title}. ${genres}. ${COUNTRIES[show.country] ?? ''}. ${extra.o ?? ''} ${(show.themes ?? []).join(', ')}`.trim();
}

// Vetores guardados como inteiros de 8 bits: ocupam um quarto do espaço.
// A escala é de cada vetor: os valores são pequenos e uma escala única perderia quase toda a precisão.
export function quantize(vector) {
  const max = vector.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  return Int8Array.from(vector, (v) => Math.round((v / max) * 127));
}

export function searchVectors(ids, matrix, query, dims = DIMS) {
  return ids
    .map((id, i) => {
      let score = 0;
      let square = 0;
      for (let d = 0; d < dims; d++) {
        const value = matrix[i * dims + d];
        score += value * query[d];
        square += value * value;
      }
      // Dividir pelo tamanho desfaz a escala de cada série.
      return { id, score: score / (Math.sqrt(square) || 1) };
    })
    .sort((a, b) => b.score - a.score);
}

const MEANING_WEIGHT = 7;

// Soma as duas notas de cada título: a das palavras, de 0 a 1, e a do sentido,
// pela distância até o último dos candidatos da IA. Quem vai bem nas duas
// sobe, e o acerto exato não perde o lugar para um palpite da IA.
export function fuse(text, meaning, depth = 600) {
  const top = text[0]?.score || 1;
  const near = meaning.slice(0, depth);
  const best = near[0]?.score || 1;
  const floor = near.at(-1)?.score ?? 0;
  const scores = new Map();
  for (const { id, score } of text.slice(0, depth)) scores.set(id, score / top);
  for (const { id, score } of near)
    scores.set(
      id,
      (scores.get(id) ?? 0) + (MEANING_WEIGHT * (score - floor)) / best,
    );
  return [...scores]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score);
}
