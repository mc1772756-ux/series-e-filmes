// Onde cada título fica em public/data. Formato em docs/formato-catalogo.md.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

export const DATA = new URL('../public/data/', import.meta.url);
export const LISTS = ['catalog', 'series', 'filmes'];
export const SHARDS = 128;

export const listOf = (show) => (show.dorama ? 'catalog' : show.type === 'movie' ? 'filmes' : 'series');

// Arquivo que ainda não existe vale o valor dado; arquivo estragado é erro.
export async function readJson(name, fallback, dir = DATA) {
  try {
    return JSON.parse(await readFile(new URL(name, dir), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw error;
  }
}

const write = (name, value, dir) => writeFile(new URL(name, dir), JSON.stringify(value) + '\n');

export async function readLists(dir = DATA) {
  const lists = await Promise.all(LISTS.map((n) => readJson(`${n}.json`, { shows: [] }, dir)));
  // O catálogo antigo, só de doramas, não tem os campos type e dorama.
  const [doramas, ...others] = lists;
  return {
    ...doramas,
    shows: [...doramas.shows.map((s) => ({ type: 'tv', dorama: true, ...s })), ...others.flatMap((l) => l.shows)],
  };
}

export async function writeLists({ shows, updatedAt, missingInBrazil }, dir = DATA) {
  for (const name of LISTS) {
    await write(`${name}.json`, { updatedAt, missingInBrazil, shows: shows.filter((s) => listOf(s) === name) }, dir);
  }
}

// Sinopses e elenco já gravados, para não consultar de novo o que não mudou.
export async function readDetails(dir = DATA) {
  const overviews = await readJson('sinopses.json', {}, dir);
  const doramas = await readJson('people.json', { people: {}, shows: {} }, dir);
  const all = { people: { ...doramas.people }, shows: { ...doramas.shows }, overviews };
  for (let i = 0; i < SHARDS; i++) {
    const shard = await readJson(`detalhes/${i}.json`, { people: {}, shows: {} }, dir);
    Object.assign(all.people, shard.people);
    for (const [id, { o, ...credits }] of Object.entries(shard.shows)) {
      all.overviews[id] ??= { o };
      if (credits.cast) all.shows[id] = credits;
    }
  }
  return all;
}

// Elenco só dos títulos dados.
function peopleOf(credits, people) {
  const used = new Set(Object.values(credits).flatMap((c) => [...(c.cast ?? []), ...(c.directors ?? []), ...(c.writers ?? [])]));
  return Object.fromEntries(Object.entries(people).filter(([id]) => used.has(Number(id))));
}

export async function writeDetails(shows, { people, shows: credits }, overviews, dir = DATA) {
  await mkdir(new URL('detalhes/', dir), { recursive: true });
  const shards = Array.from({ length: SHARDS }, () => ({}));
  for (const show of shows) {
    shards[show.tmdbId % SHARDS][show.id] = { o: overviews[show.id]?.o ?? '', ...credits[show.id] };
  }
  for (const [i, titles] of shards.entries()) {
    await write(`detalhes/${i}.json`, { shows: titles, people: peopleOf(titles, people) }, dir);
  }
  // Arquivos só dos doramas: mapa, recomendação e busca por descrição.
  const doramas = shows.filter((s) => s.dorama);
  const mine = Object.fromEntries(doramas.filter((s) => credits[s.id]).map((s) => [s.id, credits[s.id]]));
  await write('people.json', { people: peopleOf(mine, people), shows: mine }, dir);
  await write('sinopses.json', Object.fromEntries(doramas.map((s) => [s.id, { o: overviews[s.id]?.o ?? '' }])), dir);
}
