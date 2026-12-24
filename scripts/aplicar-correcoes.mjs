// Aplica as correções aos dados já gravados, sem consultar o TMDB nem o OMDb.
import { readTranslations, tidyTitles, translate } from './correcoes-lib.mjs';
import { writeManifest } from './manifest-lib.mjs';
import {
  DATA,
  readDetails,
  readLists,
  writeDetails,
  writeLists,
} from './store-lib.mjs';

const list = await readLists();
// A mesma ordem da atualização do catálogo, para os arquivos mudarem o mínimo.
list.shows.sort((a, b) => a.tmdbId - b.tmdbId || a.type.localeCompare(b.type));
const { people, shows, overviews } = await readDetails();
tidyTitles(list.shows);
await writeDetails(
  list.shows,
  { people, shows },
  translate(overviews, await readTranslations()),
);
await writeLists(list);
await writeManifest(DATA);
