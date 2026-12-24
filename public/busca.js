// Busca por descrição: funções puras, usadas pelo app, pelo robô e pelos testes.
import { normalize, COUNTRIES, genreLabel } from './lib.js';
import { countryName } from './details.js';

// O robô e o celular precisam usar o mesmo modelo para os vetores combinarem.
export const MODEL = 'Xenova/multilingual-e5-small';
export const DTYPE = 'q8';
export const DIMS = 384;
export const LIBRARY =
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

const STOP = new Set(
  (
    'a o as os um uma uns umas de do da dos das e ou em no na nos nas num numa que se com sem por ' +
    'pelo pela para pra ao aos ele ela eles elas seu sua seus suas quem onde como quando mas mais muito muita ' +
    'serie dorama drama filme movie film historia sobre quero algo tem ter ser esta este essa esse isso vai ' +
    'the an and of to in on with his her their who is are was be for from by at as it its he she they'
  ).split(' '),
);

// Radical simples: tira plural e a vogal final, o bastante para "médicas" achar "médico".
export function stem(word) {
  let w = word;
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

// Cada linha é um tema: expressões em português e em inglês que querem dizer quase o mesmo.
const CONCEPTS = [
  'medico, medica, doutor, doutora, cirurgiao, cirurgia, hospital, doctor, surgeon, medical',
  'volta no tempo, voltar no tempo, voltou no tempo, viajou no tempo, volta para o passado, volta ao passado, viagem no tempo, viaja no tempo, viajar no tempo, viajante do tempo, time travel, time slip, travels back in time',
  'apaixona, apaixonar, apaixonou, apaixonam, paixao, amor, romance, romantico, namoro, love, romantic, falls in love',
  'rival, rivais, inimigo, inimiga, odeia, adversario, enemy, enemies to lovers, rivalry',
  'chefe, ceo, patrao, presidente da empresa, diretor da empresa, herdeiro, herdeira, boss, chaebol, heir',
  'escritorio, empresa, trabalho, funcionario, colega de trabalho, office, workplace, coworker, company',
  'escola, colegio, colegial, estudante, aluno, aluna, professor, professora, school, student, teacher, high school',
  'universidade, faculdade, campus, university, college',
  'vinganca, vingar, se vingar, revenge, avenge',
  'assassinato, assassino, homicidio, crime, matar, morte misteriosa, serial killer, murder, killer',
  'detetive, policial, policia, investigacao, investigar, investiga, delegado, detective, police, investigation',
  'advogado, advogada, promotor, juiz, juiza, tribunal, julgamento, lawyer, attorney, prosecutor, judge, court',
  'vampiro, vampira, vampire',
  'fantasma, espirito, assombracao, ghost, spirit',
  'zumbi, apocalipse, epidemia, zombie, apocalypse, virus outbreak',
  'sobrenatural, magia, magico, bruxa, feiticeiro, demonio, deus, imortal, supernatural, magic, witch, demon, immortal, goblin',
  'reencarnacao, reencarna, vida passada, renasce, renascer, segunda chance de vida, reincarnation, rebirth, reborn, past life',
  'troca de corpo, trocam de corpo, corpo trocado, body swap, body switch',
  'amnesia, perde a memoria, perdeu a memoria, memoria perdida, memory loss',
  'rei, rainha, principe, princesa, palacio, coroa, imperador, imperatriz, dinastia, king, queen, prince, princess, palace, emperor, dynasty, royal',
  'epoca, historico, antigamente, joseon, era antiga, historical, period drama, costume drama, ancient',
  'contrato de casamento, casou por contrato, casamento falso, casamento por contrato, namoro falso, contract marriage, fake marriage, fake relationship',
  'casamento, casar, casou, casam, casado, casada, marido, esposa, noivo, noiva, marriage, wedding, husband, wife',
  'divorcio, divorciado, divorciada, separacao, divorce',
  'amigos de infancia, amigo de infancia, amiga de infancia, primeiro amor, reencontro, childhood friend, first love, reunion',
  'familia, mae, pai, filho, filha, irmao, irma, family, mother, father, siblings',
  'comida, cozinha, cozinheiro, chef, restaurante, padaria, food, cooking, restaurant, bakery',
  'cantor, cantora, idol, ator, atriz, famoso, celebridade, musica, banda, singer, actor, actress, celebrity, music, band',
  'esporte, atleta, futebol, beisebol, natacao, luta, sports, athlete, baseball',
  'guerra, soldado, militar, exercito, war, soldier, military, army',
  'espiao, agente secreto, mafia, gangster, gangue, spy, secret agent, mafia, gang',
  'sobrevivencia, sobreviver, jogo mortal, survival, death game',
  'comedia, engracado, divertido, leve, comedy, funny, lighthearted',
  'triste, chorar, doenca, cancer, luto, tragedia, sad, illness, grief, tragedy, terminal illness',
  'suspense, misterio, segredo, thriller, mystery, secret',
  'pobre, rico, riqueza, divida, dinheiro, poor, rich, debt, money',
  'identidade falsa, disfarce, se passa por, finge ser, disguise, undercover, fake identity',
];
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

const COUNTRY_WORDS = {
  KR: 'coreia coreano sul korean',
  JP: 'japao japones japanese',
  CN: 'china chines chinese',
  TW: 'taiwan taiwanes',
  TH: 'tailandia tailandes thai',
};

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
export function buildIndex(shows, details = {}) {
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
    ]
      .filter(Boolean)
      .join('. ');
    const list = terms(text);
    for (const t of list) counts.set(t, (counts.get(t) ?? 0) + 1);
    return { id: show.id, counts, length: list.length };
  });
  const frequency = new Map();
  for (const doc of docs)
    for (const t of doc.counts.keys())
      frequency.set(t, (frequency.get(t) ?? 0) + 1);
  const average =
    docs.reduce((sum, d) => sum + d.length, 0) / (docs.length || 1);
  return { docs, frequency, average };
}

// Pontuação BM25, com bônus para quem atende mais partes da descrição.
export function searchText(index, query) {
  const wanted = [...new Set(terms(query))];
  if (!wanted.length) return [];
  const found = [];
  for (const doc of index.docs) {
    let score = 0;
    let matched = 0;
    for (const t of wanted) {
      const n = doc.counts.get(t);
      if (!n) continue;
      const df = index.frequency.get(t);
      const rarity = Math.log(1 + (index.docs.length - df + 0.5) / (df + 0.5));
      score +=
        ((rarity * (n * 2.2)) /
          (n + 1.2 * (0.25 + (0.75 * doc.length) / index.average))) *
        (t[0] === '#' ? 1.5 : 1);
      matched++;
    }
    if (matched)
      found.push({
        id: doc.id,
        score: score * (0.3 + matched / wanted.length),
      });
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

// Alterna as duas listas, para o melhor de cada uma ficar no topo: a IA entende a frase,
// e o texto acerta palavras exatas que ela deixa passar.
export function fuse(text, meaning, depth = 300) {
  const seen = new Set();
  const result = [];
  for (let i = 0; i < depth; i++) {
    for (const item of [meaning[i], text[i]]) {
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        result.push(item);
      }
    }
  }
  return result;
}
