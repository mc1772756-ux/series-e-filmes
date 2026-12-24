// Aplica as correções aos dados já gravados, sem consultar o TMDB nem o OMDb.
import { writeFile } from 'node:fs/promises';
import {
  dropRepeated,
  readTranslations,
  tidyTitles,
  translate,
} from './correcoes-lib.mjs';
import { writeManifest } from './manifest-lib.mjs';
import {
  DATA,
  readDetails,
  readJson,
  readLists,
  writeDetails,
  writeLists,
} from './store-lib.mjs';

const list = await readLists();
// A mesma ordem da atualização do catálogo, para os arquivos mudarem o mínimo.
list.shows.sort((a, b) => a.tmdbId - b.tmdbId || a.type.localeCompare(b.type));
list.shows = dropRepeated(list.shows);
const { people, shows, overviews } = await readDetails();
tidyTitles(list.shows);
await writeDetails(
  list.shows,
  { people, shows },
  translate(overviews, await readTranslations()),
);
await writeLists(list);
const ids = new Set(list.shows.map((s) => s.id));
for (const name of ['episodes.json', 'episodes-series.json']) {
  const file = await readJson(name, null);
  if (!file) continue;
  const kept = Object.entries(file.shows).filter(([id]) => ids.has(id));
  if (kept.length === Object.keys(file.shows).length) continue;
  file.shows = Object.fromEntries(kept);
  await writeFile(new URL(name, DATA), JSON.stringify(file) + '\n');
}
await writeManifest(DATA);
