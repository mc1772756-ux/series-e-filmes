// Monta os lotes para etiquetar: doramas primeiro, depois os mais populares.
// Uso: node etiquetas/preparar.mjs <pasta de saída> [títulos por lote]
import { mkdir, writeFile } from 'node:fs/promises';
import { readDetails, readLists } from '../scripts/store-lib.mjs';
import { lerResultados } from './lib.mjs';

const [out, size = '90'] = process.argv.slice(2);
const { shows } = await readLists();
const { overviews } = await readDetails();
const prontos = await lerResultados();
const clean = (t) =>
  String(t ?? '')
    .replace(/\s+/g, ' ')
    .replaceAll('|', '/')
    .trim();
const cut = (t, max) =>
  t.length > max ? t.slice(0, max).replace(/\s\S*$/, '') + '…' : t;
const line = (s) =>
  [
    s.id.replace('tmdb-', ''),
    clean(s.title),
    `${s.year ?? '?'}, ${s.country ?? '?'}, ${s.dorama ? 'dorama' : s.type === 'movie' ? 'filme' : 'série'}`,
    (s.genres ?? []).join(', '),
    (s.themes ?? []).join(', '),
    cut(clean(overviews[s.id]), s.dorama ? 900 : 500) || '(sem sinopse)',
  ].join(' | ');
const fila = shows
  .filter((s) => !prontos.has(s.id.replace('tmdb-', '')))
  .sort((a, b) => b.dorama - a.dorama || b.popularity - a.popularity);
await mkdir(out, { recursive: true });
let n = 0;
for (let i = 0; i < fila.length; i += Number(size))
  await writeFile(
    `${out}/${String(++n).padStart(3, '0')}.txt`,
    fila
      .slice(i, i + Number(size))
      .map(line)
      .join('\n') + '\n',
  );
console.log(`${fila.length} títulos em ${n} lotes`);
