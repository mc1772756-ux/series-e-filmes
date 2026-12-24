// Calcula no robô o vetor de cada título, para o celular só precisar calcular o da frase.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { pipeline } from '@huggingface/transformers';
import { MODEL, DTYPE } from '../public/busca.js';
import { updateVectors } from './vectors-lib.mjs';
import { DATA, readDetails, readLists, shardOf } from './store-lib.mjs';

const read = (name) =>
  readFile(new URL(name, DATA)).catch((e) => {
    if (e.code === 'ENOENT') return null;
    throw e;
  });
const readIndex = async (name) =>
  JSON.parse((await read(`${name}.json`)) ?? 'null');

const { shows } = await readLists();
const { overviews } = await readDetails();
const texts = Object.fromEntries(
  Object.entries(overviews).map(([id, o]) => [id, { o }]),
);
// Arquivo único antigo, só de doramas: aproveitado na primeira vez.
const legacy = {
  index: await readIndex('vetores'),
  matrix: await read('vetores.bin'),
};

// O modelo (cerca de 120 MB) só é baixado se algum vetor precisar ser calculado.
let extract = null;
const embed = async (items) => {
  extract ??= await pipeline('feature-extraction', MODEL, { dtype: DTYPE });
  return (await extract(items, { pooling: 'mean', normalize: true })).tolist();
};

await mkdir(new URL('vetores/', DATA), { recursive: true });
const shards = new Map();
for (const show of shows) {
  const k = shardOf(show);
  if (!shards.has(k)) shards.set(k, []);
  shards.get(k).push(show);
}
let done = 0;
for (const [k, list] of shards) {
  const index = await readIndex(`vetores/${k}`);
  const previous = index
    ? { index, matrix: await read(`vetores/${k}.bin`) }
    : legacy;
  const result = await updateVectors(list, texts, previous, embed);
  done += result.done;
  if (result.done || !index) {
    await writeFile(
      new URL(`vetores/${k}.json`, DATA),
      JSON.stringify(result.index) + '\n',
    );
    await writeFile(new URL(`vetores/${k}.bin`, DATA), result.matrix);
  }
}
for (const name of await readdir(new URL('vetores/', DATA))) {
  if (!shards.has(Number(name.split('.')[0])))
    await rm(new URL(`vetores/${name}`, DATA));
}
await Promise.all(
  ['vetores.json', 'vetores.bin'].map((n) =>
    rm(new URL(n, DATA), { force: true }),
  ),
);
console.log(`${done} vetores calculados, ${shows.length} no total`);
