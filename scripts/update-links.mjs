import { readFile, writeFile } from 'node:fs/promises';
import { QUERY, buildLinks } from './links-lib.mjs';

const data = new URL('../public/data/', import.meta.url);
const { shows } = JSON.parse(
  await readFile(new URL('catalog.json', data), 'utf8'),
);
const res = await fetch(
  'https://query.wikidata.org/sparql?' + new URLSearchParams({ query: QUERY }),
  {
    headers: {
      Accept: 'application/sparql-results+json',
      'User-Agent': 'meus-doramas/1.0',
    },
    signal: AbortSignal.timeout(90000),
  },
);
if (!res.ok) throw new Error(`Wikidata respondeu ${res.status}`);
const links = buildLinks((await res.json()).results.bindings, shows);
// Resposta vazia indica falha na fonte; fica o arquivo anterior.
if (!Object.keys(links.shows).length)
  throw new Error('Nenhuma ligação recebida. Nada foi alterado.');
await writeFile(new URL('links.json', data), JSON.stringify(links) + '\n');
console.log(`${Object.keys(links.shows).length} séries com adaptações`);
