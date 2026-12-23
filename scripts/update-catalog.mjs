import { readFile, writeFile } from 'node:fs/promises';
import { createClient, buildCatalog } from './catalog-lib.mjs';
import { addDetails } from './details-lib.mjs';

const key = process.env.TMDB_API_KEY?.trim();
if (!key) {
  console.error('Defina TMDB_API_KEY.');
  process.exit(1);
}
const file = new URL('../public/data/catalog.json', import.meta.url);
const previous = JSON.parse(await readFile(file, 'utf8'));
const get = createClient(key);
const { overviews, ...catalog } = await buildCatalog(get, previous);
// Sinopses à parte, para o catálogo continuar leve.
await writeFile(new URL('../public/data/sinopses.json', import.meta.url), JSON.stringify(overviews) + '\n');
const peopleFile = new URL('../public/data/people.json', import.meta.url);
const details = await addDetails(get, catalog.shows, JSON.parse(await readFile(peopleFile, 'utf8')));
await writeFile(peopleFile, JSON.stringify(details.people) + '\n');
console.log(`detalhes: ${details.asked} consultadas, ${details.failed} com falha, ${Object.keys(details.people.people).length} pessoas`);
await writeFile(file, JSON.stringify(catalog) + '\n');

const count = (p, field) => catalog.shows.filter((s) => s[field].includes(p)).length;
console.log(`${catalog.shows.length} séries`);
for (const p of ['netflix', 'prime', 'disney', 'viki']) {
  console.log(`${p}: ${count(p, 'platforms')} no Brasil, ${count(p, 'unconfirmed')} não confirmadas`);
}
if (catalog.missingInBrazil.length) console.log('Sem dados no Brasil:', catalog.missingInBrazil.join(', '));
