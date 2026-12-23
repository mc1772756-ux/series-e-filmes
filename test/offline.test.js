import test from 'node:test';
import assert from 'node:assert/strict';
import { saveData, keepCovers, formatBytes, coverUrl, DATA_FILES, DATA } from '../public/offline.js';

function fakeStore(limit = Infinity) {
  const boxes = new Map();
  return {
    boxes,
    async open(name) {
      if (!boxes.has(name)) boxes.set(name, new Map());
      const box = boxes.get(name);
      return {
        match: async (url) => box.get(url),
        keys: async () => [...box.keys()].map((url) => ({ url })),
        put: async (url, res) => {
          if (box.size >= limit) throw Object.assign(new Error('cheio'), { name: 'QuotaExceededError' });
          box.set(url, res);
        },
      };
    },
  };
}
const ok = { ok: true, status: 200 };

test('os dados incluem as três listas e os 128 arquivos de detalhes', () => {
  assert.equal(DATA_FILES.length, 136);
  for (const f of ['data/catalog.json', 'data/series.json', 'data/filmes.json', 'data/detalhes/127.json']) assert.ok(DATA_FILES.includes(f));
});

test('arquivo que ainda não existe não conta como falha; erro e falta de rede contam', async () => {
  const store = fakeStore();
  const fetchImpl = async (url) => {
    if (url === 'b') return { ok: false, status: 404 };
    if (url === 'c') return { ok: false, status: 500 };
    if (url === 'd') throw new Error('sem rede');
    return ok;
  };
  assert.equal(await saveData({ files: ['a', 'b', 'c', 'd'], fetchImpl, store }), 2);
  assert.deepEqual([...store.boxes.get(DATA).keys()], ['a']);
});

test('capas repetidas, vazias ou já guardadas não são baixadas', async () => {
  const store = fakeStore();
  const asked = [];
  const fetchImpl = async (url) => { asked.push(url); return ok; };
  await keepCovers(['/a.jpg'], { fetchImpl, store });
  const result = await keepCovers(['/a.jpg', '/b.jpg', '/b.jpg', null], { fetchImpl, store });
  assert.deepEqual(result, { asked: 1, failed: 0 });
  assert.deepEqual(asked, [coverUrl('/a.jpg'), coverUrl('/b.jpg')]);
});

test('sem espaço, o download para e avisa', async () => {
  const store = fakeStore(2);
  const posters = Array.from({ length: 50 }, (_, i) => `/${i}.jpg`);
  await assert.rejects(keepCovers(posters, { fetchImpl: async () => ok, store }), { name: 'QuotaExceededError' });
});

test('parar o download interrompe a fila', async () => {
  const stop = new AbortController();
  let asked = 0;
  const fetchImpl = async () => { asked++; stop.abort(); return ok; };
  await keepCovers(Array.from({ length: 50 }, (_, i) => `/${i}.jpg`), { fetchImpl, store: fakeStore(), signal: stop.signal });
  assert.ok(asked <= 6);
});

test('tamanhos em MB e GB', () => {
  assert.equal(formatBytes(4_400_000), '4,4 MB');
  assert.equal(formatBytes(312_000_000), '312 MB');
  assert.equal(formatBytes(1_500_000_000), '1,5 GB');
  assert.equal(formatBytes(undefined), '');
});
