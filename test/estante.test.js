import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseShelf,
  sortShelf,
  moveId,
  chunk,
  spineLook,
  scoreText,
  isLight,
} from '../public/estante-lib.js';

const item = (id, title, score, at) => ({ id, show: { title }, score, at });
const items = [
  item('a', 'Beta', 7, '2026-01-02'),
  item('b', 'alfa', 9.5, '2026-01-01'),
  item('c', 'Gama', null, '2026-03-01'),
];
const ids = (list) => list.map((i) => i.id);

test('ordena por nota, nome, data e ordem própria', () => {
  assert.deepEqual(ids(sortShelf(items, 'score')), ['b', 'a', 'c']);
  assert.deepEqual(ids(sortShelf(items, 'title')), ['b', 'a', 'c']);
  assert.deepEqual(ids(sortShelf(items, 'date')), ['c', 'a', 'b']);
  assert.deepEqual(ids(sortShelf(items, 'mine', ['c', 'b'])), ['c', 'b', 'a']);
  assert.deepEqual(ids(items), ['a', 'b', 'c'], 'não muda a lista recebida');
});

test('move antes ou depois e ignora alvo desconhecido', () => {
  assert.deepEqual(moveId(['a', 'b', 'c'], 'c', 'a'), ['c', 'a', 'b']);
  assert.deepEqual(moveId(['a', 'b', 'c'], 'a', 'c', true), ['b', 'c', 'a']);
  assert.deepEqual(moveId(['a', 'b'], 'a', 'x'), ['a', 'b']);
  assert.deepEqual(moveId(['a', 'b'], 'a', 'a'), ['a', 'b']);
});

test('dados estragados não quebram a estante', () => {
  assert.deepEqual(parseShelf(null), {
    view: 'list',
    order: { watched: 'score', wishlist: 'date' },
    mine: { watched: [], wishlist: [] },
  });
  assert.deepEqual(
    parseShelf({
      view: 'x',
      order: 1,
      mine: { watched: ['a', 2, 'a'], wishlist: 'b' },
    }).mine,
    { watched: ['a'], wishlist: [] },
  );
});

test('prateleiras, aparência e nota', () => {
  assert.deepEqual(chunk([1, 2, 3], 2), [[1, 2], [3]]);
  assert.deepEqual(chunk([1], 0), [[1]]);
  assert.deepEqual(chunk([], 8), []);
  assert.deepEqual(spineLook('tmdb-1'), spineLook('tmdb-1'));
  assert.equal(scoreText(9.5), '9,5');
  assert.equal(scoreText(0), '0');
  assert.equal(scoreText(null), '—');
});

test('versão leve em celular fraco', () => {
  assert.equal(isLight({ memory: 4, cores: 8 }), false);
  assert.equal(isLight({}), false);
  for (const weak of [
    { memory: 2 },
    { cores: 2 },
    { saveData: true },
    { reducedMotion: true },
    { effects: 'leve' },
  ])
    assert.equal(isLight(weak), true);
});
