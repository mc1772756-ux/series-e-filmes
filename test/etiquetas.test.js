import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { filterShows } from '../public/lib.js';
import {
  hasTags,
  KINDS,
  lettersOf,
  readNames,
  tagGroups,
  tagsOf,
} from '../public/lib/etiquetas.js';
import { syncData } from '../public/dados.js';

const data = (name) =>
  JSON.parse(readFileSync(new URL(`../public/data/${name}`, import.meta.url)));
const names = readNames([
  ['a', 'leve', 'Leve', 'clima', 2],
  ['b', 'rir', 'Para rir', 'clima', 1],
  ['c', 'escola', 'Escola', 'tema', 1],
]);
const lists = {
  catalog: { 1: 'ab' },
  series: { 2: 'a?' },
  filmes: { 1: 'c' },
};
const shows = ['tmdb-1', 'tmdb-2', 'tmdb-m1', 'manual-1'].map((id) => ({ id }));

test('série e filme de mesmo número têm etiquetas próprias', () => {
  assert.deepEqual(
    shows.map((s) => lettersOf(s, lists)),
    ['ab', 'a?', 'c', ''],
  );
  // Letra desconhecida (nomes de outra versão) é ignorada.
  assert.deepEqual(
    tagsOf(shows[1], lists, names).map((t) => t.id),
    ['leve'],
  );
  assert.equal(lettersOf(shows[0], {}), '');
  assert.equal(lettersOf({}, lists), '');
});

test('o filtro exige todas as etiquetas escolhidas', () => {
  const ids = (tags) =>
    filterShows(shows, { tagged: hasTags(tags, lists, names) }).map(
      (s) => s.id,
    );
  assert.deepEqual(ids(['leve']), ['tmdb-1', 'tmdb-2']);
  assert.deepEqual(ids(['leve', 'rir']), ['tmdb-1']);
  assert.deepEqual(ids(['leve', 'escola']), []);
  assert.deepEqual(ids(['sumiu']), []);
});

test('o filtro só oferece etiquetas que existem nos títulos', () => {
  const groups = tagGroups(shows.slice(0, 2), lists, names);
  assert.deepEqual(
    groups.map((g) => [g.label, g.tags.map((t) => t.name)]),
    [['Clima', ['Leve', 'Para rir']]],
  );
});

test('nomes estragados não derrubam a leitura', () => {
  assert.equal(readNames(null).size, 0);
  assert.equal(readNames([null, ['a'], ['b', 'x', 'X', 'outro']]).size, 0);
});

test('os arquivos de etiquetas usam só letras conhecidas', () => {
  const known = readNames(data('etiquetas/nomes.json'));
  assert.ok(known.size > 50);
  assert.deepEqual(
    [...new Set([...known.values()].map((t) => t.kind))].sort(),
    Object.keys(KINDS).sort(),
  );
  for (const list of ['catalog', 'series', 'filmes']) {
    const letters = new Set(
      Object.values(data(`etiquetas/${list}.json`)).join(''),
    );
    assert.deepEqual(
      [...letters].filter((l) => !known.has(l)),
      [],
    );
  }
});

test('as indicações apontam para doramas, com motivo', () => {
  const ids = new Set(data('catalog.json').shows.map((s) => s.tmdbId));
  const folder = new URL('../public/data/parecidos/', import.meta.url);
  for (const file of readdirSync(folder)) {
    for (const [id, list] of Object.entries(data(`parecidos/${file}`))) {
      assert.equal(`${id % 16}.json`, file);
      for (const [other, reason] of list)
        assert.ok(
          ids.has(other) && other !== Number(id) && reason.length > 10,
          `${id} → ${other}`,
        );
    }
  }
});

test('o aparelho não baixa o que não usa, mas mantém o que já tem', async (t) => {
  const store = new Map();
  const at = (key) => new URL(key.url ?? key, 'http://app/').pathname;
  const cache = {
    match: async (key) => store.get(at(key))?.clone(),
    put: async (key, value) => void store.set(at(key), value),
    delete: async (key) => store.delete(at(key)),
    keys: async () => [...store.keys()].map((p) => ({ url: `http://app${p}` })),
  };
  globalThis.caches = { open: async () => cache };
  t.after(() => {
    delete globalThis.caches;
  });
  let mark = '1';
  t.mock.method(globalThis, 'fetch', async (address) => {
    const body = address.startsWith('data/manifest.json')
      ? { files: { 'catalog.json': ['c', 1], 'x.json': [mark, 1] } }
      : { mark };
    return new Response(JSON.stringify(body));
  });
  const spare = (name) => name === 'x.json';
  assert.equal((await syncData({ spare })).updated, 1);
  assert.ok(!store.has('/data/x.json'));
  assert.equal((await syncData()).updated, 1);
  mark = '2';
  assert.equal((await syncData({ spare })).updated, 1);
  assert.deepEqual(await (await cache.match('data/x.json')).json(), {
    mark: '2',
  });
});
