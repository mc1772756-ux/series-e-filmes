import { readFile, writeFile } from 'node:fs/promises';
import { addRatings } from './ratings-lib.mjs';

const key = process.env.OMDB_API_KEY?.trim();
if (!key) {
  console.error('Defina OMDB_API_KEY.');
  process.exit(1);
}
const file = new URL('../public/data/catalog.json', import.meta.url);
const catalog = JSON.parse(await readFile(file, 'utf8'));
const done = await addRatings(catalog.shows, key);
if (done) await writeFile(file, JSON.stringify(catalog) + '\n');

const count = (test) => catalog.shows.filter(test).length;
console.log(`${done} consultas nesta execução`);
console.log(`com IMDb: ${count((s) => s.imdb)}, com Rotten: ${count((s) => s.rt)}, faltam consultar: ${count((s) => s.imdbId && !s.ratingsAt)}`);
