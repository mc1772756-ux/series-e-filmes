import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  REPEATED,
  dropSeen,
  moveRepeated,
  parseBackup,
} from '../public/lib.js';
import { decode, encode } from '../public/dupla-lib.js';
import { dropRepeated } from '../scripts/correcoes-lib.mjs';

const show = (id) => ({ id, title: 'Cooked' });

test('o que foi salvo no repetido passa para o título que fica', () => {
  const saved = { 'tmdb-117840': { score: 8, show: show('tmdb-117840') } };
  assert.deepEqual(moveRepeated('watched', saved), {
    'tmdb-65517': { score: 8, show: show('tmdb-65517') },
  });
  assert.equal(Object.keys(saved)[0], 'tmdb-117840');
});

test('salvo nos dois: nada se perde', () => {
  const { 'tmdb-77031': entry } = moveRepeated('diary', {
    'tmdb-77031': { note: '', episodes: { '1x2': 'b' } },
    'tmdb-278755': { note: 'piloto', episodes: { '1x1': 'a' } },
  });
  assert.equal(entry.note, 'piloto');
  assert.deepEqual(entry.episodes, { '1x1': 'a', '1x2': 'b' });
  const watched = moveRepeated('watched', {
    'tmdb-65517': { score: null },
    'tmdb-117840': { score: 7 },
  });
  assert.equal(watched['tmdb-65517'].score, 7);
});

test('listas, capa, estante, maratona e avisos acompanham', () => {
  const lists = moveRepeated('lists', {
    a: { cover: 'tmdb-339206', items: { 'tmdb-339206': { addedAt: 'x' } } },
  });
  assert.equal(lists.a.cover, 'tmdb-2437');
  assert.deepEqual(Object.keys(lists.a.items), ['tmdb-2437']);
  const ids = ['tmdb-2437', 'tmdb-339206'];
  assert.deepEqual(moveRepeated('marathon', { off: ids }).off, ['tmdb-2437']);
  const shelf = moveRepeated('estante', { mine: { watched: ids } });
  assert.deepEqual(shelf.mine.watched, ['tmdb-2437']);
  assert.deepEqual(moveRepeated('avisados', { 'tmdb-278755': '1x1' }), {
    'tmdb-77031': '1x1',
  });
});

test('assistido não fica também em "Quero ver"', () => {
  const wish = { 'tmdb-2437': {}, 'tmdb-1': {} };
  assert.deepEqual(dropSeen(wish, { 'tmdb-2437': {} }), { 'tmdb-1': {} });
});

test('backup antigo entra já com o título que fica', () => {
  const data = parseBackup(
    JSON.stringify({
      watched: { 'tmdb-117840': { score: 9, show: show('tmdb-117840') } },
      custom: {},
      wishlist: { 'tmdb-278755': { show: show('tmdb-278755') } },
      dismissed: { 'tmdb-339206': { title: 'Pocoyo' } },
    }),
  );
  assert.deepEqual(Object.keys(data.watched), ['tmdb-65517']);
  assert.deepEqual(Object.keys(data.wishlist), ['tmdb-77031']);
  assert.deepEqual(Object.keys(data.dismissed), ['tmdb-2437']);
});

test('link antigo de sessão a dois vale o título que fica', () => {
  const found = decode(
    encode({ watched: [['tmdb-117840', 8]], wish: ['tmdb-339206'] }),
  );
  assert.deepEqual([...found.watched], [['tmdb-65517', 8]]);
  assert.deepEqual([...found.wish], ['tmdb-2437']);
});

test('o robô não traz o repetido de volta, e os dados não o têm', () => {
  const all = [...Object.keys(REPEATED), ...Object.values(REPEATED)];
  const kept = dropRepeated(all.map((id) => ({ id })));
  assert.deepEqual(
    kept.map((s) => s.id),
    Object.values(REPEATED),
  );
  const ids = ['catalog', 'series', 'filmes'].flatMap((name) =>
    JSON.parse(
      readFileSync(new URL(`../public/data/${name}.json`, import.meta.url)),
    ).shows.map((s) => s.id),
  );
  for (const [old, id] of Object.entries(REPEATED)) {
    assert.ok(!ids.includes(old), old);
    assert.ok(ids.includes(id), id);
  }
});
