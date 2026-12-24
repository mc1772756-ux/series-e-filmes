import { createClient, buildCatalog, PROVIDERS } from './catalog-lib.mjs';
import { addDetails } from './details-lib.mjs';
import { readTranslations, tidyTitles, translate } from './correcoes-lib.mjs';
import {
  LISTS,
  listOf,
  readLists,
  writeLists,
  readDetails,
  writeDetails,
} from './store-lib.mjs';

const key = process.env.TMDB_API_KEY?.trim();
if (!key) {
  console.error('Defina TMDB_API_KEY.');
  process.exit(1);
}
const previous = await readLists();
const get = createClient(key);
const { overviews, ...catalog } = await buildCatalog(get, previous);
const before = await readDetails();
const details = await addDetails(get, catalog.shows, before);
// Sinopse que veio vazia desta vez não apaga a que já havia.
const texts = Object.fromEntries(
  catalog.shows.map((s) => [
    s.id,
    overviews[s.id]?.o || before.overviews[s.id] || '',
  ]),
);
tidyTitles(catalog.shows);
await writeDetails(
  catalog.shows,
  details.people,
  translate(texts, await readTranslations()),
);
await writeLists(catalog);
console.log(
  `detalhes: ${details.asked} consultados, ${details.failed} com falha, ${Object.keys(details.people.people).length} pessoas`,
);

for (const name of LISTS)
  console.log(
    `${name}: ${catalog.shows.filter((s) => listOf(s) === name).length} títulos`,
  );
for (const p of Object.keys(PROVIDERS)) {
  const count = (field) =>
    catalog.shows.filter((s) => s[field].includes(p)).length;
  console.log(
    `${p}: ${count('platforms')} no Brasil, ${count('unconfirmed')} não confirmados`,
  );
}
if (catalog.missingInBrazil.length)
  console.log('Sem dados no Brasil:', catalog.missingInBrazil.join(', '));
