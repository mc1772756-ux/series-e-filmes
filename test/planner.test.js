import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQueue,
  localDate,
  parseMarathon,
  planWeek,
} from '../public/planner.js';

const monday = new Date(2026, 11, 21, 23, 30);
const all = (n) => Array(7).fill(n);
const shows = [
  { id: 'a', title: 'A', platforms: ['netflix'] },
  { id: 'b', title: 'B', platforms: ['viki'] },
];
const want = (id, addedAt) => ({ show: { title: id.toUpperCase() }, addedAt });
const codes = (plan) =>
  plan.days.map((d) => d.items.map((e) => `${e.id}${e.season}x${e.episode}`));

test('assistindo vem antes do Quero ver e continua de onde parou', () => {
  const queue = buildQueue({
    shows,
    wishlist: { a: want('a', '1') },
    diary: { b: { updatedAt: '2', episodes: { '1x1': {} } } },
    episodes: {
      a: { seasons: [2], runtime: 60 },
      b: { seasons: [2, 1], runtime: 60 },
    },
  });
  assert.deepEqual(
    queue.map((s) => [s.id, s.watching]),
    [
      ['b', true],
      ['a', false],
    ],
  );
  assert.deepEqual(codes(planWeek(queue, all(120), monday)).slice(0, 3), [
    ['b1x2', 'b2x1'],
    ['a1x1', 'a1x2'],
    [],
  ]);
});

test('respeita streamings, assistidas, séries completas e falta de dados', () => {
  const base = { shows, wishlist: { a: want('a', '1'), b: want('b', '2') } };
  assert.deepEqual(
    buildQueue({ ...base, streamings: ['viki'] }).map((s) => s.id),
    ['b'],
  );
  assert.deepEqual(
    buildQueue({ ...base, watched: { a: {} } }).map((s) => s.id),
    ['b'],
  );
  const done = { a: { episodes: { '1x1': {} } } };
  assert.deepEqual(
    buildQueue({ ...base, diary: done, episodes: { a: { seasons: [1] } } }).map(
      (s) => s.id,
    ),
    ['b'],
  );
  assert.equal(planWeek(buildQueue(base), all(120), monday).noData.length, 2);
});

test('só episódios inteiros, sem trocar de série, e avisa o que não cabe', () => {
  const queue = buildQueue({
    shows,
    wishlist: { a: want('a', '1'), b: want('b', '2') },
    episodes: {
      a: { seasons: [2], runtime: 70 },
      b: { seasons: [2], runtime: 30 },
    },
  });
  // Terça (dia 2) tem 40 min: o episódio de A não cabe e B não passa na frente.
  assert.deepEqual(
    codes(planWeek(queue, [0, 100, 40, 70, 0, 0, 0], monday)).slice(0, 3),
    [['a1x1'], [], ['a1x2']],
  );
  const short = planWeek(queue, all(45), monday);
  assert.deepEqual(
    short.tooLong.map((s) => s.id),
    ['a'],
  );
  assert.deepEqual(codes(short)[0], ['b1x1']);
});

test('episódio futuro só entra a partir da estreia', () => {
  const queue = buildQueue({
    shows,
    wishlist: { a: want('a', '1') },
    episodes: {
      a: {
        seasons: [2],
        runtime: null,
        upcoming: [{ season: 1, episode: 2, date: '2026-12-23' }],
      },
    },
  });
  const plan = planWeek(queue, all(180), monday);
  assert.deepEqual(codes(plan).slice(0, 3), [['a1x1'], [], ['a1x2']]);
  assert.equal(plan.days[0].items[0].estimated, true);
});

test('datas locais e ajustes inválidos', () => {
  assert.equal(localDate(monday), '2026-12-21');
  assert.deepEqual(parseMarathon({ minutes: [-1, 'x', 30], off: [1, 'a'] }), {
    minutes: [0, 0, 30, 0, 0, 0, 0],
    off: ['a'],
  });
});

test('usa temporadas do catálogo e não agenda episódio ainda sem data', () => {
  const queue = buildQueue({
    shows: [
      {
        id: 'a',
        title: 'A',
        platforms: ['netflix'],
        seasons: [3],
        runtime: 60,
      },
    ],
    wishlist: { a: want('a', '1') },
    episodes: {
      a: {
        last: { season: 1, episode: 1, date: '2026-12-14' },
        upcoming: [{ season: 1, episode: 2, date: '2026-12-22' }],
      },
    },
  });
  assert.deepEqual(codes(planWeek(queue, all(600), monday)).flat(), [
    'a1x1',
    'a1x2',
  ]);
});

test('série que ainda não estreou só entra com data', () => {
  const queue = buildQueue({
    shows: [
      {
        id: 'a',
        title: 'A',
        platforms: ['netflix'],
        seasons: [3],
        runtime: 60,
      },
    ],
    wishlist: { a: want('a', '1') },
    episodes: {
      a: {
        last: null,
        upcoming: [{ season: 1, episode: 1, date: '2026-12-22' }],
      },
    },
  });
  assert.deepEqual(codes(planWeek(queue, all(600), monday)).slice(0, 3), [
    [],
    ['a1x1'],
    [],
  ]);
});

test('série marcada como assistida não volta à agenda, mesmo começada no diário', () => {
  const show = { id: 'a', title: 'A', seasons: [3] };
  const diary = { a: { show, episodes: { '1x1': { at: null, min: null } } } };
  assert.equal(buildQueue({ shows: [show], diary }).length, 1);
  assert.equal(
    buildQueue({ shows: [show], diary, watched: { a: { show } } }).length,
    0,
  );
});

test('filme entra inteiro, sem episódio, e não trava a fila nos dias curtos', () => {
  const queue = buildQueue({
    shows: [
      { id: 'f', title: 'F', type: 'movie', runtime: 130 },
      { id: 'a', title: 'A', seasons: [2], runtime: 60 },
    ],
    wishlist: { f: want('f', '1'), a: want('a', '2') },
  });
  const plan = planWeek(queue, [180, 60, 180, 0, 0, 0, 0], monday);
  assert.deepEqual(
    plan.days[0].items.map((e) => e.id),
    ['a'],
  );
  assert.deepEqual(
    plan.days[1].items.map((e) => [e.id, e.movie, e.minutes]),
    [['f', true, 130]],
  );
  assert.deepEqual(plan.noData, []);
  const unknown = buildQueue({
    wishlist: { f: { show: { title: 'F', type: 'movie' } } },
  });
  assert.deepEqual([unknown[0].minutes, unknown[0].estimated], [120, true]);
});
