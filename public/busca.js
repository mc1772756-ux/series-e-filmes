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

// details[id] = { o: sinopse }; os temas já vêm em cada série do catálogo.
// `tagsOf(show)` devolve os nomes das etiquetas de clima e tema do título.
export function buildIndex(shows, details = {}, tagsOf = () => []) {
  const docs = shows.map((show) => {
    const extra = details[show.id] ?? {};
    const counts = new Map();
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
    const list = terms(text);
    for (const t of list) counts.set(t, (counts.get(t) ?? 0) + 1);
    return { id: show.id, show, counts, length: list.length };
  });
  const frequency = new Map();
  for (const doc of docs)
    for (const t of doc.counts.keys())
      frequency.set(t, (frequency.get(t) ?? 0) + 1);
  const average =
    docs.reduce((sum, d) => sum + d.length, 0) / (docs.length || 1);
  return { docs, frequency, average };
}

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
    for (const term of index.frequency.keys()) {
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
    const df = index.frequency.get(t) ?? 0;
    return Math.log(1 + (index.docs.length - df + 0.5) / (df + 0.5));
  };
  const found = new Map();
  const add = (t, weight) => {
    if (!index.frequency.has(t) || found.get(t)?.weight >= weight) return;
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
  const found = [];
  for (const doc of index.docs) {
    const size = K1 * (1 - B + (B * doc.length) / index.average);
    let score = 0;
    let covered = 0;
    for (const { alternatives, cover, boost } of wanted) {
      let best = 0;
      let weight = 0;
      for (const option of alternatives) {
        const n = doc.counts.get(option.term);
        if (!n) continue;
        const value = (option.value * (n * (K1 + 1))) / (n + size);
        if (value > best) {
          best = value;
          weight = option.weight;
        }
      }
      if (!best) continue;
      score += best * boost;
      covered += weight === 1 ? cover : cover * Math.min(1, weight * 2);
    }
    if (!covered) continue;
    score *= 0.05 + (covered / total) ** 1.6;
    for (const fits of hints) if (!fits(doc.show)) score *= MISSED_HINT;
    score *= 1 + (POPULARITY * Math.log1p(doc.show.popularity || 0)) / 8;
    found.push({ id: doc.id, score });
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
