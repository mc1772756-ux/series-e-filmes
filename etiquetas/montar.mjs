// Junta os lotes, as retiradas e as palavras-chave, e grava public/data/etiquetas/.
// Uso: node etiquetas/montar.mjs. Formato em etiquetas/LEIA-ME.md.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import {
  DATA,
  LISTS,
  listOf,
  readDetails,
  readLists,
} from '../scripts/store-lib.mjs';
import { lerLinhas, lerResultados, tipos, vocab } from './lib.mjs';

const local = (name) => readFile(new URL(name, import.meta.url), 'utf8');
const lidas = await lerResultados();
const retirar = lerLinhas(await local('retirar.txt'));
const { temas, generos } = JSON.parse(await local('palavras.json'));
const { shows } = await readLists();
const { overviews } = await readDetails();

const porTema = new Map();
for (const [tag, words] of Object.entries(temas))
  for (const w of words) porTema.set(w, [...(porTema.get(w) ?? []), tag]);
const porGenero = new Map();
for (const [tag, names] of Object.entries(generos))
  for (const n of names) porGenero.set(n, tag);

const CASAL = [
  'inimigos',
  'amigos-amor',
  'contrato',
  'triangulo',
  'primeiro-amor',
  'nova-chance',
  'proibido',
  'amor-trabalho',
];
const MAX = 7;
// Até aqui a palavra-chave ainda pode somar: título já bem descrito fica como foi lido.
const BASTA = 5;

function etiquetas(show) {
  const id = show.id.replace('tmdb-', '');
  const genres = show.genres ?? [];
  const fora = new Set(retirar.get(id));
  const tags = new Set((lidas.get(id) ?? []).filter((t) => !fora.has(t)));
  // Segunda chance sem história de amor é recomeço de vida.
  if (tags.has('nova-chance') && !tags.has('romance')) {
    tags.delete('nova-chance');
    tags.add('recomeco');
  }
  // Etiqueta de casal vem sempre com romance.
  if (CASAL.some((t) => tags.has(t)) && !tags.has('romance')) {
    const rest = [...tags];
    tags.clear();
    for (const t of ['romance', ...rest]) tags.add(t);
  }
  const extras = [
    ...genres.map((g) => porGenero.get(g)),
    ...(show.themes ?? []).flatMap((t) => porTema.get(t.toLowerCase()) ?? []),
  ].filter((t) => t && !fora.has(t));
  for (const t of extras) if (tags.size < BASTA) tags.add(t);
  // Infantil que assusta de brincadeira não ganha "Dá medo" nem "Sombrio".
  const infantil = genres.some((g) => g === 'Kids' || g === 'Família');
  if (tags.has('criancas') && (tags.has('medo') || tags.has('sombrio'))) {
    if (infantil) {
      tags.delete('medo');
      tags.delete('sombrio');
    } else tags.delete('criancas');
  }
  return [...tags].slice(0, MAX);
}

// Uma letra por etiqueta. Etiqueta nova entra no fim do vocabulário, para as letras não mudarem.
const LETRAS =
  'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.!*()~$+,;:@/=?^|&%#';
const nomes = Object.entries(vocab).flatMap(([tipo, tags]) =>
  Object.entries(tags).map(([tag, [nome]]) => ({ tag, nome, tipo })),
);
const letra = new Map(nomes.map(({ tag }, i) => [tag, LETRAS[i]]));
if (nomes.length > LETRAS.length) throw new Error('Faltam letras');

const out = Object.fromEntries(LISTS.map((n) => [n, {}]));
const conta = {};
let sem = 0;
for (const show of shows) {
  const tags = etiquetas(show);
  const bad = tags.filter((t) => !tipos.has(t));
  if (bad.length) throw new Error(`${show.id}: ${bad}`);
  if (!tags.length) {
    sem++;
    continue;
  }
  for (const t of tags) conta[t] = (conta[t] ?? 0) + 1;
  out[listOf(show)][show.tmdbId] = tags.map((t) => letra.get(t)).join('');
}
const dir = new URL('etiquetas/', DATA);
await rm(dir, { recursive: true, force: true });
await mkdir(dir, { recursive: true });
const save = (name, value) =>
  writeFile(new URL(name, dir), JSON.stringify(value) + '\n');
await save(
  'nomes.json',
  nomes.map(({ tag, nome, tipo }) => [
    letra.get(tag),
    tag,
    nome,
    tipo,
    conta[tag] ?? 0,
  ]),
);
for (const name of LISTS) await save(`${name}.json`, out[name]);
const novos = shows.filter((s) => !lidas.has(s.id.replace('tmdb-', '')));
console.log(
  `${shows.length} títulos, ${sem} sem etiqueta, ${novos.length} só pelas palavras-chave`,
);
console.log(
  Object.entries(conta)
    .map((e) => e.join(' '))
    .join(', '),
);
if (process.argv.includes('--novos'))
  for (const s of novos)
    console.log(s.id, s.title, (overviews[s.id] ?? '').slice(0, 80));
