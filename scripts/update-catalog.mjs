import { readFile, writeFile } from 'node:fs/promises';
import { createClient, buildCatalog } from './catalog-lib.mjs';

const key = process.env.TMDB_API_KEY?.trim();
if (!key) {
  console.error('Defina TMDB_API_KEY.');
  process.exit(1);
}
const file = new URL('../public/data/catalog.json', import.meta.url);
const previous = JSON.parse(await readFile(file, 'utf8'));
const catalog = await buildCatalog(createClient(key), previous);
await writeFile(file, JSON.stringify(catalog) + '\n');

const count = (p, field) => catalog.shows.filter((s) => s[field].includes(p)).length;
console.log(`${catalog.shows.length} séries`);
for (const p of ['netflix', 'prime', 'disney', 'viki']) {
  console.log(`${p}: ${count(p, 'platforms')} no Brasil, ${count(p, 'unconfirmed')} não confirmadas`);
}
if (catalog.missingInBrazil.length) console.log('Sem dados no Brasil:', catalog.missingInBrazil.join(', '));
