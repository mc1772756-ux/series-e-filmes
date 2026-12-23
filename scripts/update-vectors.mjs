// Calcula no robô o vetor de cada série, para o celular só precisar calcular o da frase.
import { readFile, writeFile } from 'node:fs/promises';
import { pipeline } from '@huggingface/transformers';
import { MODEL, DTYPE } from '../public/busca.js';
import { updateVectors } from './vectors-lib.mjs';

const data = new URL('../public/data/', import.meta.url);
const read = (name) => readFile(new URL(name, data)).catch((e) => { if (e.code === 'ENOENT') return null; throw e; });

const catalog = JSON.parse(await read('catalog.json'));
const details = JSON.parse(await read('sinopses.json') ?? '{}');
const index = JSON.parse(await read('vetores.json') ?? 'null');
const matrix = await read('vetores.bin');

// O modelo (cerca de 120 MB) só é baixado se algum vetor precisar ser calculado.
let extract = null;
const embed = async (texts) => {
  extract ??= await pipeline('feature-extraction', MODEL, { dtype: DTYPE });
  return (await extract(texts, { pooling: 'mean', normalize: true })).tolist();
};
const result = await updateVectors(catalog.shows, details, { index, matrix }, embed);

if (result.done) {
  await writeFile(new URL('vetores.json', data), JSON.stringify(result.index) + '\n');
  await writeFile(new URL('vetores.bin', data), result.matrix);
}
console.log(`${result.done} vetores calculados, ${result.index.ids.length} no total`);
