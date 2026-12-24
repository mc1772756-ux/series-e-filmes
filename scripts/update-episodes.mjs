import { writeFile } from 'node:fs/promises';
import { createClient } from './catalog-lib.mjs';
import { buildEpisodes } from './episodes-lib.mjs';
import { DATA, readJson } from './store-lib.mjs';

const key = process.env.TMDB_API_KEY?.trim();
if (!key) {
  console.error('Defina TMDB_API_KEY.');
  process.exit(1);
}
const get = createClient(key);
for (const [list, file] of [
  ['catalog', 'episodes'],
  ['series', 'episodes-series'],
]) {
  const { shows } = await readJson(`${list}.json`, { shows: [] });
  if (!shows.length) continue;
  const previous = await readJson(`${file}.json`, { shows: {} });
  const next = await buildEpisodes(get, shows, previous);
  // Sem mudança, não grava, para não criar um commit à toa.
  if (JSON.stringify(next.shows) !== JSON.stringify(previous.shows)) {
    await writeFile(new URL(`${file}.json`, DATA), JSON.stringify(next) + '\n');
  }
  const found = Object.values(next.shows);
  console.log(
    `${file}: ${found.length} séries com episódios, ${found.filter((s) => s.upcoming.length).length} com lançamentos marcados`,
  );
}
