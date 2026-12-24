import { readFile, writeFile } from 'node:fs/promises';
import { addRatings, syncMemory } from './ratings-lib.mjs';

const key = process.env.OMDB_API_KEY?.trim();
if (!key) {
  console.error('Defina OMDB_API_KEY.');
  process.exit(1);
}
const data = (name) => new URL(`../public/data/${name}`, import.meta.url);
// Só a falta do arquivo é normal; um arquivo estragado não pode ser sobrescrito.
const readJson = (name, fallback) =>
  readFile(data(name), 'utf8').then(JSON.parse, (error) => {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  });

// Doramas, outras séries e filmes (os dois últimos podem ainda não existir).
const lists = [];
for (const name of ['catalog.json', 'series.json', 'filmes.json']) {
  const list = await readJson(name, null);
  if (list) lists.push({ name, list, before: JSON.stringify(list) });
}
const memory = await readJson('notas.json', {});
const titles = lists.flatMap(({ list }) => list.shows);

const restored = syncMemory(titles, memory);
const done = await addRatings(titles, key);
syncMemory(titles, memory);
for (const { name, list, before } of lists) {
  const after = JSON.stringify(list);
  if (after !== before) await writeFile(data(name), after + '\n');
}
await writeFile(data('notas.json'), JSON.stringify(memory) + '\n');

const count = (test) => titles.filter(test).length;
console.log(
  `${done} consultas nesta execução, ${restored} recuperadas da memória`,
);
console.log(
  `com IMDb: ${count((s) => s.imdb)}, com Rotten: ${count((s) => s.rt)}, faltam consultar: ${count((s) => s.imdbId && !s.ratingsAt)}`,
);
