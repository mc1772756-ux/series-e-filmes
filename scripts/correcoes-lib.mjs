// Correções que a atualização do catálogo não pode desfazer:
// sinopses traduzidas e espaços sobrando nos títulos.
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';

const FOLDER = new URL('./traducoes/', import.meta.url);

// Espaço ou quebra de linha a mais não faz o texto ser outro.
const squash = (text) => text.replace(/\s+/g, ' ').trim();
export const mark = (text) =>
  createHash('sha1').update(squash(text)).digest('hex').slice(0, 12);

// { id: { src: marca do texto original, pt: tradução } }
export async function readTranslations(dir = FOLDER) {
  const names = (await readdir(dir)).filter((n) => n.endsWith('.json')).sort();
  const parts = await Promise.all(
    names.map(async (n) => JSON.parse(await readFile(new URL(n, dir), 'utf8'))),
  );
  return Object.assign({}, ...parts);
}

// Só troca o texto que foi de fato traduzido: se o TMDB trouxer outro, vale o novo.
// Tradução vazia tira o texto que só dizia não haver sinopse.
export function translate(overviews, table) {
  const out = { ...overviews };
  for (const [id, { src, pt }] of Object.entries(table)) {
    if (out[id] && mark(out[id]) === src) out[id] = pt;
  }
  return out;
}

export function tidyTitles(shows) {
  for (const show of shows) show.title = show.title.replace(/\s+/g, ' ').trim();
  return shows;
}
