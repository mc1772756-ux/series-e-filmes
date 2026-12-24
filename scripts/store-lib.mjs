// Onde cada título fica em public/data. Formato em docs/formato-catalogo.md.
import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';

export const DATA = new URL('../public/data/', import.meta.url);
export const LISTS = ['catalog', 'series', 'filmes'];

// Sinopses, elenco e vetores são repartidos pela faixa do número do TMDB: os títulos novos
// caem nas últimas faixas, e o celular baixa de novo só o que mudou.
export const shardOf = (show) => Math.floor(show.tmdbId / 10000);
export const PEOPLE_SHARDS = 64;

export const listOf = (show) =>
  show.dorama ? 'catalog' : show.type === 'movie' ? 'filmes' : 'series';

// Arquivo que ainda não existe vale o valor dado; arquivo estragado é erro.
export async function readJson(name, fallback, dir = DATA) {
  try {
    return JSON.parse(await readFile(new URL(name, dir), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw error;
  }
}

const write = (name, value, dir) =>
  writeFile(new URL(name, dir), JSON.stringify(value) + '\n');

export async function readLists(dir = DATA) {
  const lists = await Promise.all(
    LISTS.map((n) => readJson(`${n}.json`, { shows: [] }, dir)),
  );
  // O catálogo antigo, só de doramas, não tem os campos type e dorama.
  const [doramas, ...others] = lists;
  return {
    ...doramas,
    shows: [
      ...doramas.shows.map((s) => ({ type: 'tv', dorama: true, ...s })),
      ...others.flatMap((l) => l.shows),
    ],
  };
}

export async function writeLists(
  { shows, updatedAt, missingInBrazil },
  dir = DATA,
) {
  for (const name of LISTS) {
    await write(
      `${name}.json`,
      {
        updatedAt,
        missingInBrazil,
        shows: shows.filter((s) => listOf(s) === name),
      },
      dir,
    );
  }
}

// Todos os arquivos .json de uma pasta, juntos. Pasta que não existe é vazia.
async function readFolder(folder, dir) {
  const names = await readdir(new URL(folder, dir)).catch((e) => {
    if (e.code === 'ENOENT') return [];
    throw e;
  });
  const parts = await Promise.all(
    names
      .filter((n) => n.endsWith('.json'))
      .map((n) => readJson(folder + n, undefined, dir)),
  );
  return Object.assign({}, ...parts);
}

// Grava uma pasta inteira: a faixa que ficou vazia desaparece. A pasta antiga só é
// trocada depois da nova pronta, para uma falha no meio não apagar nada.
async function writeFolder(folder, files, dir) {
  const temp = folder.replace(/\/$/, '.novo/');
  await rm(new URL(temp, dir), { recursive: true, force: true });
  await mkdir(new URL(temp, dir), { recursive: true });
  for (const [name, value] of files)
    await write(`${temp}${name}.json`, value, dir);
  await rm(new URL(folder, dir), { recursive: true, force: true });
  await rename(new URL(temp, dir), new URL(folder, dir));
}

function group(entries, keyOf) {
  const groups = new Map();
  for (const [item, key, value] of entries) {
    const shard = keyOf(item);
    if (!groups.has(shard)) groups.set(shard, {});
    groups.get(shard)[key] = value;
  }
  return groups;
}

// Sinopses e elenco já gravados, para não consultar de novo o que não mudou.
// Os arquivos antigos, só de doramas (sinopses.json e people.json), valem como ponto de partida.
export async function readDetails(dir = DATA) {
  const old = await readJson('people.json', { people: {}, shows: {} }, dir);
  const oldTexts = await readJson('sinopses.json', {}, dir);
  const overviews = Object.fromEntries(
    Object.entries(oldTexts).map(([id, v]) => [id, v.o]),
  );
  return {
    people: { ...old.people, ...(await readFolder('pessoas/', dir)) },
    shows: { ...old.shows, ...(await readFolder('elenco/', dir)) },
    overviews: { ...overviews, ...(await readFolder('sinopses/', dir)) },
  };
}

export async function writeDetails(
  shows,
  { people, shows: credits },
  overviews,
  dir = DATA,
) {
  const texts = shows
    .filter((s) => overviews[s.id])
    .map((s) => [s, s.id, overviews[s.id]]);
  await writeFolder('sinopses/', group(texts, shardOf), dir);
  const cast = shows
    .filter((s) => credits[s.id])
    .map((s) => [s, s.id, credits[s.id]]);
  await writeFolder('elenco/', group(cast, shardOf), dir);
  const used = new Set(
    cast.flatMap(([, , c]) => [...c.cast, ...c.directors, ...c.writers]),
  );
  const persons = [...used]
    .filter((id) => people[id])
    .sort((a, b) => a - b)
    .map((id) => [id, id, people[id]]);
  await writeFolder(
    'pessoas/',
    group(persons, (id) => id % PEOPLE_SHARDS),
    dir,
  );
  await Promise.all(
    ['people.json', 'sinopses.json'].map((n) =>
      rm(new URL(n, dir), { force: true }),
    ),
  );
}
