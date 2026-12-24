import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIBRARY } from '../public/busca.js';
import { forgetVectors, syncData } from '../public/dados.js';
import { cleanSaved, parseBackup, spotifyLinks } from '../public/lib.js';

const read = (file) =>
  readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const json = (value) =>
  new Response(JSON.stringify(value), {
    headers: { 'content-type': 'application/json' },
  });

// Cada valor destes travava uma tela, e continuava travando ao reabrir o app.
const BROKEN = {
  themes: 'x',
  country: 5,
  seasons: [3e8],
  poster: { a: 1 },
  year: { a: 1 },
  runtime: '60',
  cast: {},
  type: 7,
  dorama: 'sim',
};

test('campo de tipo errado no backup sai, e o título fica', () => {
  const data = parseBackup(
    JSON.stringify({
      watched: { a: { score: 8, show: { title: 'A', ...BROKEN } } },
      wishlist: { b: { show: { title: 'B', ...BROKEN } } },
      custom: { 'manual-1': { title: 'C', ...BROKEN } },
    }),
  );
  assert.deepEqual(data.watched, { a: { score: 8, show: { title: 'A' } } });
  assert.deepEqual(data.wishlist, { b: { show: { title: 'B' } } });
  assert.deepEqual(data.custom, { 'manual-1': { title: 'C' } });
  const diary = { d: { show: { title: 'D', ...BROKEN }, episodes: {} } };
  assert.deepEqual(cleanSaved('diary', diary), {
    d: { show: { title: 'D' }, episodes: {} },
  });
});

test('nenhum título do catálogo perde dados na conferência', () => {
  for (const file of ['catalog', 'series', 'filmes']) {
    const { shows } = JSON.parse(read(`public/data/${file}.json`));
    const saved = Object.fromEntries(shows.map((show) => [show.id, { show }]));
    assert.deepEqual(cleanSaved('watched', saved), saved);
  }
});

test('título com meio emoji ainda abre: o endereço do Spotify não falha', () => {
  assert.match(spotifyLinks({ title: 'A\ud83d' }).playlists, /search\/A\//);
  assert.match(spotifyLinks({ title: '😀' }).playlists, /%F0%9F%98%80/);
});

test('a política da página permite a biblioteca da IA e proíbe código solto', () => {
  const html = read('public/index.html');
  const policy = html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  const scripts = policy.match(/script-src ([^;]+);/)[1].split(' ');
  assert.ok(scripts.includes(LIBRARY));
  assert.ok(!scripts.includes("'unsafe-inline'"));
  assert.ok(!scripts.includes("'unsafe-eval'"));
  // Código solto na página seria bloqueado pela política.
  assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)|\son[a-z]+=/);
});

test('a versão da IA é a mesma no app e na rotina', () => {
  const { devDependencies } = JSON.parse(read('package.json'));
  assert.ok(
    LIBRARY.endsWith(`@${devDependencies['@huggingface/transformers']}`),
  );
});

test('apagar a IA tira os vetores e não os baixa de novo', async (t) => {
  const store = new Map();
  const at = (key) => new URL(key.url ?? key, 'http://app/').pathname;
  const cache = {
    match: async (key) => store.get(at(key))?.clone(),
    put: async (key, value) => void store.set(at(key), value),
    delete: async (key) => store.delete(at(key)),
    keys: async () => [...store.keys()].map((p) => ({ url: `http://app${p}` })),
  };
  // Sobra de um download interrompido, fora da lista de arquivos guardados.
  await cache.put('data/vetores/9.bin', json({}));
  globalThis.caches = { open: async () => cache };
  t.after(() => {
    delete globalThis.caches;
  });
  const asked = [];
  let mark = '1';
  t.mock.method(globalThis, 'fetch', async (address) => {
    asked.push(address);
    if (address !== 'data/manifest.json') return json({});
    return json({
      files: { 'catalog.json': ['c', 1], 'vetores/0.bin': [mark, 1] },
    });
  });
  // Apagar no meio de uma atualização também vale.
  const syncing = syncData({ vectors: true });
  await forgetVectors();
  await syncing;
  assert.deepEqual([...store.keys()].sort(), [
    '/data/catalog.json',
    '/data/manifest.json',
  ]);
  asked.length = 0;
  mark = '2';
  await syncData();
  assert.deepEqual(asked, ['data/manifest.json']);
});
