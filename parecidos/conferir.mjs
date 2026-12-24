// Confere os dados prontos de etiquetas e parecidos. Uso: node parecidos/conferir.mjs
import { readFile, readdir } from 'node:fs/promises';
import { DATA, LISTS, readJson, readLists } from '../scripts/store-lib.mjs';

const erros = [];
const erro = (text) => erros.push(text);
const { shows } = await readLists();

const nomes = await readJson('etiquetas/nomes.json');
const letras = new Map(nomes.map(([letra, codigo]) => [letra, codigo]));
if (letras.size !== nomes.length) erro('letra repetida');
let comEtiqueta = 0;
for (const name of LISTS) {
  const tags = await readJson(`etiquetas/${name}.json`);
  const { shows: list } = await readJson(`${name}.json`);
  const ids = new Set(list.map((s) => String(s.tmdbId)));
  for (const [id, text] of Object.entries(tags)) {
    comEtiqueta++;
    const codes = [...text].map((c) => letras.get(c));
    if (!ids.has(id)) erro(`${name} ${id}: fora do catálogo`);
    if (codes.includes(undefined)) erro(`${name} ${id}: letra sem nome`);
    if (new Set(codes).size !== codes.length) erro(`${name} ${id}: repetida`);
    if (codes.length > 7) erro(`${name} ${id}: mais de 7`);
    if (
      codes.includes('criancas') &&
      (codes.includes('medo') || codes.includes('sombrio'))
    )
      erro(`${name} ${id}: infantil com medo ou sombrio`);
  }
}

const doramas = new Set(shows.filter((s) => s.dorama).map((s) => s.tmdbId));
const files = await readdir(new URL('parecidos/', DATA));
if (files.length !== 16) erro(`parecidos: ${files.length} partes`);
let indicacoes = 0;
for (const file of files) {
  const text = await readFile(new URL(`parecidos/${file}`, DATA), 'utf8');
  for (const [x, list] of Object.entries(JSON.parse(text))) {
    if (Number(x) % 16 !== parseInt(file)) erro(`${x}: parte errada`);
    if (!doramas.has(Number(x))) erro(`${x}: não é dorama do catálogo`);
    if (!list.length || list.length > 4) erro(`${x}: ${list.length} itens`);
    if (new Set(list.map(([y]) => y)).size !== list.length)
      erro(`${x}: indicação repetida`);
    for (const [y, motivo] of list) {
      indicacoes++;
      if (!doramas.has(y) || y === Number(x)) erro(`${x}: ${y} inválido`);
      if (motivo.length < 25 || motivo.length > 110 || /["“”]|\.$/.test(motivo))
        erro(`${x} ${y}: motivo "${motivo}"`);
    }
  }
}
console.log(
  `${comEtiqueta} títulos com etiqueta, ${indicacoes} indicações, ${erros.length} erros`,
);
for (const e of erros.slice(0, 30)) console.log(' ', e);
process.exitCode = erros.length ? 1 : 0;
