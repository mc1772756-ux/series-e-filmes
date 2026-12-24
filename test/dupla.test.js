import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  selectShared,
  encode,
  decode,
  extract,
  cross,
  MAX_SENT,
  MAX_CHARS,
} from '../public/dupla-lib.js';

const b64 = (bytes) => Buffer.from(bytes).toString('base64url');
const title = 'TEXTO-PESSOAL';
const entry = (extra) => ({ show: { title }, ...extra });

test('o link vai e volta com ids, notas e Quero ver', () => {
  const shared = selectShared(
    { 'tmdb-333': entry({ score: 8.5 }), 'tmdb-m11': entry({ score: null }) },
    { 'tmdb-25': entry(), 'tmdb-m1882756': entry() },
  );
  const back = decode(encode(shared));
  assert.deepEqual(
    [...back.watched],
    [
      ['tmdb-333', 8.5],
      ['tmdb-m11', null],
    ],
  );
  assert.deepEqual([...back.wish], ['tmdb-25', 'tmdb-m1882756']);
});

test('não leva texto, título à mão nem notas quando desmarcadas', () => {
  const shared = selectShared(
    {
      'tmdb-1': entry({ score: 9, at: '2026-01-01' }),
      'manual-segredo': entry({ score: 10 }),
    },
    {},
    false,
  );
  assert.deepEqual(shared.watched, [['tmdb-1', null]]);
  assert.equal(shared.manual, 1);
  const raw = Buffer.from(encode(shared), 'base64url').toString();
  assert.ok(!raw.includes(title) && !raw.includes('segredo'));
});

test('lista grande é cortada e o link continua cabendo', () => {
  const list = (n, prefix) =>
    Object.fromEntries(
      Array.from({ length: n }, (_, i) => [
        prefix + (i * 997 + 1),
        entry({ score: i % 11 }),
      ]),
    );
  const shared = selectShared(list(5000, 'tmdb-'), list(900, 'tmdb-m'));
  assert.equal(shared.watched.length + shared.wish.length, MAX_SENT);
  assert.equal(shared.left, 5900 - MAX_SENT);
  assert.equal(shared.watched[0][1], 10);
  const code = encode(shared);
  assert.ok(code.length < MAX_CHARS, String(code.length));
  assert.equal(decode(code).watched.size, shared.watched.length);
});

test('link estragado ou malicioso é recusado', () => {
  const good = encode({ watched: [['tmdb-5', 7]], wish: [] });
  for (const code of [
    '',
    null,
    'a b',
    '<script>',
    good.slice(0, -2),
    good + 'AAAA',
    'A'.repeat(MAX_CHARS + 1),
    b64([2, 0, 0, 0, 0]),
    b64([1, 1, 5, 101, 0, 0, 0]),
    b64([1, 0xff, 0xff, 0xff, 0x7f]),
    b64([1, 0xff, 0xff, 0xff, 0xff, 1]),
    b64([1, 1, 0, 10, 0, 0, 0]),
  ])
    assert.equal(decode(code), null, String(code).slice(0, 30));
});

test('acha o código num recado colado', () => {
  assert.equal(extract('veja https://x.io/app/#dupla=AbC_-1 ok?'), 'AbC_-1');
  assert.equal(extract('https://x.io/app/'), null);
  assert.equal(extract('dupla=AbC'), 'AbC');
});

test('cruza sem repetir e sem mexer nas listas', () => {
  const ids = Array.from({ length: 9 }, (_, i) => `tmdb-${i + 1}`);
  const byId = new Map(ids.map((id) => [id, { id }]));
  const mine = {
    watched: { 'tmdb-4': { score: 9 }, 'tmdb-5': { score: 9 } },
    wishlist: { 'tmdb-1': {}, 'tmdb-3': {} },
    dismissed: { 'tmdb-8': {} },
  };
  const before = JSON.stringify(mine);
  const theirs = {
    watched: new Map([
      ['tmdb-5', 8],
      ['tmdb-6', 10],
      ['tmdb-3', 3],
    ]),
    wish: new Set(['tmdb-1', 'tmdb-2', 'tmdb-4', 'tmdb-999']),
  };
  const found = cross(byId, mine, theirs, () => ids);
  assert.deepEqual(found.both, ['tmdb-1']);
  assert.deepEqual(found.theyWant, ['tmdb-2']);
  assert.deepEqual(found.iWant, []);
  assert.deepEqual(found.theyLiked, [{ id: 'tmdb-6', score: 10 }]);
  assert.deepEqual(found.iLiked, [{ id: 'tmdb-4', score: 9 }]);
  assert.deepEqual(found.fresh, ['tmdb-7', 'tmdb-9']);
  assert.equal(found.unknown, 1);
  assert.equal(JSON.stringify(mine), before);
});
