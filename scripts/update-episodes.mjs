import { readFile, writeFile } from 'node:fs/promises';
import { createClient } from './catalog-lib.mjs';
import { buildEpisodes } from './episodes-lib.mjs';

const key = process.env.TMDB_API_KEY?.trim();
if (!key) {
  console.error('Defina TMDB_API_KEY.');
  process.exit(1);
}
const data = (name) => new URL(`../public/data/${name}.json`, import.meta.url);
const read = async (name) => JSON.parse(await readFile(data(name), 'utf8'));
const { shows } = await read('catalog');
const previous = await read('episodes');
const next = await buildEpisodes(createClient(key), shows, previous);
// Sem mudança, não grava, para não criar um commit à toa.
if (JSON.stringify(next.shows) !== JSON.stringify(previous.shows)) {
  await writeFile(data('episodes'), JSON.stringify(next) + '\n');
}
const list = Object.values(next.shows);
console.log(`${list.length} séries com episódios, ${list.filter((s) => s.upcoming.length).length} com lançamentos marcados`);
