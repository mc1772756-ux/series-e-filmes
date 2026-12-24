import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanLists, cleanSaved, parseBackup } from '../public/lib.js';
import {
  createList,
  editList,
  mergeLists,
  removeList,
  setItem,
} from '../public/listas-lib.js';

const values = { name: ' Natal ', emoji: '🎄', color: '#2f8f6b' };
const show = { id: 't1', title: 'Um' };
const backup = (lists) =>
  JSON.stringify({ watched: {}, custom: {}, ...(lists && { lists }) });

test('criar, colocar, tirar e apagar', () => {
  let lists = createList({}, values, 'a');
  assert.equal(lists.a.name, 'Natal');
  assert.equal(createList(lists, { name: '  ' }, 'b'), lists);
  lists = setItem(lists, 'a', show, true);
  lists = editList(lists, 'a', { cover: 't1', name: '' });
  assert.equal(lists.a.name, 'Natal');
  lists = setItem(lists, 'a', show, false);
  assert.deepEqual(lists.a.items, {});
  assert.equal(lists.a.cover, null);
  assert.deepEqual(removeList(lists, 'a'), {});
});

test('o que foi salvo volta igual, e o estragado não derruba o app', () => {
  const good = setItem(createList({}, values, 'a'), 'a', show, true);
  assert.deepEqual(cleanSaved('lists', good), good);
  const bad = cleanLists({
    a: { name: 5, emoji: '<img>', color: 'url(x)', cover: 'z', items: 'x' },
    b: null,
  });
  assert.deepEqual(Object.keys(bad), ['a']);
  assert.equal(bad.a.name, 'Sem nome');
  assert.equal(bad.a.emoji, '📋');
  assert.equal(bad.a.color, '#b4436c');
  assert.equal(bad.a.cover, null);
  assert.deepEqual(bad.a.items, {});
  assert.deepEqual(cleanLists([1]), {});
});

test('backup: antigo entra, lista estragada é recusada', () => {
  assert.deepEqual(parseBackup(backup()).lists, {});
  const good = setItem(createList({}, values, 'a'), 'a', show, true);
  assert.deepEqual(parseBackup(backup(good)).lists, good);
  for (const lists of ['x', { a: 1 }, { a: { name: 'n', items: { t: 1 } } }])
    assert.throws(() => parseBackup(backup(lists)), /não é um backup/);
});

test('importar não tira títulos daqui', () => {
  const mine = setItem(createList({}, values, 'a'), 'a', show, true);
  const theirs = setItem(
    createList({}, { ...values, name: 'Outro' }, 'a'),
    'a',
    { id: 't2', title: 'Dois' },
    true,
  );
  const merged = mergeLists(mine, theirs);
  assert.deepEqual(Object.keys(merged.a.items).sort(), ['t1', 't2']);
  assert.equal(merged.a.name, 'Natal');
});
