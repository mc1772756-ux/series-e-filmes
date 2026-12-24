import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIndex,
  searchText,
  searchVectors,
  fuse,
  passageText,
  quantize,
  DIMS,
  MODEL,
} from '../public/busca.js';
import { hintsOf } from '../public/busca-palavras.js';
import { updateVectors } from '../scripts/vectors-lib.mjs';

const shows = [
  { id: 'a', title: 'Dr. Tempo', genres: ['Drama'], country: 'KR' },
  { id: 'b', title: 'Cozinha do Amor', genres: ['Comédia'], country: 'KR' },
  {
    id: 'c',
    title: 'Slip',
    genres: ['Drama'],
    country: 'JP',
    themes: ['time travel'],
  },
];
const details = {
  a: { o: 'Uma doutora viaja no tempo e se envolve com seu maior adversário.' },
  b: { o: 'Um chef abre um restaurante.' },
  c: { o: 'A surgeon travels back in time.' },
};
// Outros títulos, para um tema presente em dois deles contar como raro.
const others = Array.from({ length: 9 }, (_, i) => ({
  id: `o${i}`,
  title: `Outro ${i}`,
  genres: [],
}));
const ids = (query) =>
  searchText(buildIndex([...shows, ...others], details), query).map(
    (r) => r.id,
  );

test('acha pelo tema, com outras palavras e sinopse em inglês', () => {
  assert.deepEqual(
    ids('médica que volta no tempo e se apaixona pelo rival').slice(0, 2),
    ['a', 'c'],
  );
  assert.equal(ids('cozinheiro japonês').includes('b'), true);
});

test('país conta na descrição e frase vazia não devolve nada', () => {
  assert.equal(ids('médico japonês')[0], 'c');
  assert.deepEqual(ids('que de uma'), []);
});

test('funciona sem sinopses, pelo título e gênero', () => {
  assert.equal(searchText(buildIndex(shows), 'comédia')[0].id, 'b');
});

test('ordena vetores e junta as duas buscas', () => {
  const matrix = Int8Array.from([127, 0, 0, 127]);
  assert.equal(searchVectors(['x', 'y'], matrix, [0, 1], 2)[0].id, 'y');
  const text = [
    { id: 'x', score: 9 },
    { id: 'z', score: 3 },
  ];
  const meaning = [
    { id: 'x', score: 90 },
    { id: 'y', score: 89 },
    { id: 'z', score: 80 },
  ];
  // Quem vai bem nas duas fica à frente do palpite da IA.
  assert.deepEqual(
    fuse(text, meaning).map((r) => r.id),
    ['x', 'y', 'z'],
  );
  assert.deepEqual(
    fuse([], meaning).map((r) => r.id),
    ['x', 'y', 'z'],
  );
  assert.deepEqual(
    fuse(text, []).map((r) => r.id),
    ['x', 'z'],
  );
});

test('só recalcula vetor de série nova ou alterada', async () => {
  let calls = 0;
  const embed = async () => {
    calls++;
    return [new Array(DIMS).fill(0.5)];
  };
  const first = await updateVectors(shows, details, {}, embed);
  assert.equal(first.done, 3);
  assert.equal(first.matrix.length, 3 * DIMS);
  assert.equal(new Int8Array(first.matrix.buffer)[0], quantize([0.5])[0]);
  const previous = { index: first.index, matrix: first.matrix };
  assert.equal((await updateVectors(shows, details, previous, embed)).done, 0);
  assert.equal(
    (
      await updateVectors(
        shows,
        { ...details, b: { o: 'Outra.' } },
        previous,
        embed,
      )
    ).done,
    1,
  );
  assert.ok(
    (await updateVectors(shows.slice(1), details, previous, embed)).done,
  );
  assert.equal(calls, 4);
  assert.equal(first.index.model, MODEL);
  assert.ok(passageText(shows[0], details.a).startsWith('passage: Dr. Tempo'));
});

test('a busca acha o gênero pelo nome em português que aparece na tela', () => {
  const shows = [
    { id: 'x', title: 'X', genres: ['War & Politics'] },
    { id: 'y', title: 'Y', genres: ['Soap'] },
  ];
  assert.equal(searchText(buildIndex(shows), 'novela')[0]?.id, 'y');
});

test('etiquetas, palavras parecidas e mesmo começo contam', () => {
  const list = [
    { id: 'm', title: 'M' },
    { id: 'n', title: 'N' },
  ];
  const texts = {
    m: { o: 'Um sicário se aposenta.' },
    n: { o: 'Ela investigava.' },
  };
  const tagsOf = (show) => (show.id === 'n' ? ['Viagem no tempo'] : []);
  const index = buildIndex(list, texts, tagsOf);
  assert.equal(searchText(index, 'matador aposentado')[0]?.id, 'm');
  assert.equal(searchText(index, 'viagem no tempo')[0]?.id, 'n');
  assert.equal(searchText(index, 'investigação')[0]?.id, 'n');
});

test('filme, país e popularidade desempatam sem esconder ninguém', () => {
  const text = 'Um jovem luta pela coroa.';
  const list = [
    { id: 'kr', title: 'A', country: 'KR', popularity: 1 },
    { id: 'cn', title: 'B', country: 'CN', type: 'movie', popularity: 1 },
    { id: 'pop', title: 'C', country: 'KR', popularity: 500 },
  ];
  const details = Object.fromEntries(list.map((s) => [s.id, { o: text }]));
  const order = (q) =>
    searchText(buildIndex(list, details), q).map((r) => r.id);
  assert.equal(order('jovem luta pela coroa')[0], 'pop');
  assert.equal(order('filme chinês sobre a coroa')[0], 'cn');
  assert.equal(order('filme chinês sobre a coroa').length, 3);
});

test('dicas ignoram pontuação e "filme de drama" pede filme', () => {
  const movie = { type: 'movie' };
  const series = { type: 'tv' };
  assert.equal(hintsOf('filme, romântico?').length, 1);
  const hints = hintsOf('filme de drama');
  assert.equal(
    hints.every((fits) => fits(movie)),
    true,
  );
  assert.equal(
    hints.every((fits) => fits(series)),
    false,
  );
  assert.equal(hintsOf('interior do sul').length, 0);
});
