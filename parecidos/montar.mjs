// Junta os lotes e as correções e grava public/data/parecidos/. Formato em parecidos/LEIA-ME.md.
// Uso: node parecidos/montar.mjs
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { DATA, readLists } from '../scripts/store-lib.mjs';

const PARTES = 16;
const here = (name) => new URL(name, import.meta.url);
const { shows } = await readLists();
const doramas = new Set(shows.filter((s) => s.dorama).map((s) => s.tmdbId));

const links = new Map();
for (const name of (await readdir(here('lotes/'))).sort()) {
  let x;
  for (const line of (await readFile(here(`lotes/${name}`), 'utf8')).split(
    '\n',
  )) {
    if (line[0] === '=') links.set((x = Number(line.slice(1))), new Map());
    const m = line.match(/^(\d+) \| (.+)$/);
    if (m) links.get(x).set(Number(m[1]), m[2].trim());
  }
}
// "X Y | -" tira a indicação; "X Y | motivo" troca o motivo.
const revisao = await readFile(here('correcoes.txt'), 'utf8').catch(() => '');
let mudou = 0;
for (const line of revisao.split('\n')) {
  const m = line.match(/^(\d+) (\d+) \| (.+)$/);
  if (!m || !links.get(Number(m[1]))?.has(Number(m[2]))) continue;
  mudou++;
  if (m[3].trim() === '-') links.get(Number(m[1])).delete(Number(m[2]));
  else links.get(Number(m[1])).set(Number(m[2]), m[3].trim());
}

const partes = Array.from({ length: PARTES }, () => ({}));
let titulos = 0;
let total = 0;
for (const [x, found] of links) {
  // Título que saiu do catálogo some daqui também, dos dois lados.
  if (!doramas.has(x)) continue;
  const list = [...found].filter(([y]) => doramas.has(y));
  if (!list.length) continue;
  titulos++;
  total += list.length;
  partes[x % PARTES][x] = list;
}
const dir = new URL('parecidos/', DATA);
await rm(dir, { recursive: true, force: true });
await mkdir(dir, { recursive: true });
for (const [i, parte] of partes.entries())
  await writeFile(new URL(`${i}.json`, dir), JSON.stringify(parte) + '\n');
console.log(
  `${titulos} doramas com ${total} indicações; ${mudou} correções aplicadas`,
);
