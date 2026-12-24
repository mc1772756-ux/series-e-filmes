import test from 'node:test';
import assert from 'node:assert/strict';
import {
  indexPeople,
  showNeighbors,
  personNeighbors,
  ringPositions,
} from '../public/mapa-lib.js';
import { buildLinks } from '../scripts/links-lib.mjs';

const data = {
  people: { 1: { name: 'Ana' }, 2: { name: 'Bia' }, 3: { name: 'Caio' } },
  shows: {
    a: { cast: [1, 2, 99], directors: [3], writers: [3] },
    b: { cast: [1] },
    fora: { cast: [2] },
  },
};
const byId = new Map([
  ['a', { id: 'a', title: 'A', year: 2020 }],
  ['b', { id: 'b', title: 'B', year: 2024 }],
]);
const index = indexPeople(data, new Set(byId.keys()));

test('centro na série: ligações primeiro, funções somadas e pessoas sem cadastro ignoradas', () => {
  const links = { shows: { a: [{ rel: 'Baseada em', title: 'B', id: 'b' }] } };
  const items = showNeighbors('a', data, index, links);
  assert.deepEqual(
    items.map((i) => i.id),
    ['b', '1', '3', '2'],
  );
  assert.deepEqual(items[2].roles, ['directors', 'writers']);
  assert.equal(items[1].count, 2);
  assert.equal(items[3].count, 1);
});

test('centro na pessoa: assistidas primeiro, depois as mais novas', () => {
  assert.deepEqual(
    personNeighbors(1, index, byId).map((i) => i.id),
    ['b', 'a'],
  );
  assert.deepEqual(
    personNeighbors(1, index, byId, { a: {} }).map((i) => i.id),
    ['a', 'b'],
  );
});

test('sem os arquivos de dados o mapa fica vazio, sem erro', () => {
  assert.deepEqual(
    showNeighbors('a', null, indexPeople(null, new Set()), null),
    [],
  );
  assert.equal(ringPositions(0).length, 0);
});

test('adaptações: liga séries do catálogo e ignora nome ausente e repetidos', () => {
  const shows = [
    { id: 'tmdb-1', tmdbId: 1, title: 'Um' },
    { id: 'tmdb-2', tmdbId: 2, title: 'Dois' },
  ];
  const row = (tmdb, dir, other, label) => ({
    tmdb: { value: tmdb },
    dir: { value: dir },
    ...(other && { otherTmdb: { value: other } }),
    otherLabel: { value: label },
  });
  const out = buildLinks(
    [
      row('1', 'base', '2', 'Two'),
      row('1', 'base', '2', 'Two'),
      row('1', 'adapt', null, 'Q5'),
      row('1', 'adapt', null, 'Remake'),
    ],
    shows,
  );
  assert.deepEqual(out.shows['tmdb-1'], [
    { rel: 'Baseada em', title: 'Dois', id: 'tmdb-2' },
    { rel: 'Deu origem a', title: 'Remake', id: null },
  ]);
});
