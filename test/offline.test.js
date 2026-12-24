import test from 'node:test';
import assert from 'node:assert/strict';
import {
  keepCovers,
  pruneCovers,
  formatBytes,
  coverUrl,
  KEPT,
  BROWSED,
} from '../public/offline.js';

function fakeStore(limit = Infinity) {
  const boxes = new Map();
  return {
    boxes,
    async open(name) {
      if (!boxes.has(name)) boxes.set(name, new Map());
      const box = boxes.get(name);
      return {
        match: async (url) => box.get(url),
        delete: async (url) => box.delete(url),
        keys: async () => [...box.keys()].map((url) => ({ url })),
        put: async (url, res) => {
          if (box.size >= limit)
            throw Object.assign(new Error('cheio'), {
              name: 'QuotaExceededError',
            });
          box.set(url, res);
        },
      };
    },
  };
}
const ok = { ok: true, status: 200 };

test('capas repetidas, vazias ou já guardadas não são baixadas', async () => {
  const store = fakeStore();
  const asked = [];
  const fetchImpl = async (url) => {
    asked.push(url);
    return ok;
  };
  await keepCovers(['/a.jpg'], { fetchImpl, store });
  const result = await keepCovers(['/a.jpg', '/b.jpg', '/b.jpg', null], {
    fetchImpl,
    store,
  });
  assert.deepEqual(result, { asked: 1, failed: 0 });
  assert.deepEqual(asked, [coverUrl('/a.jpg'), coverUrl('/b.jpg')]);
});

test('sem espaço, o download para e avisa', async () => {
  const store = fakeStore(2);
  const posters = Array.from({ length: 50 }, (_, i) => `/${i}.jpg`);
  await assert.rejects(
    keepCovers(posters, { fetchImpl: async () => ok, store }),
    { name: 'QuotaExceededError' },
  );
});

test('parar o download interrompe a fila', async () => {
  const stop = new AbortController();
  let asked = 0;
  const fetchImpl = async () => {
    asked++;
    stop.abort();
    return ok;
  };
  await keepCovers(
    Array.from({ length: 50 }, (_, i) => `/${i}.jpg`),
    { fetchImpl, store: fakeStore(), signal: stop.signal },
  );
  assert.ok(asked <= 6);
});

test('tamanhos em MB e GB', () => {
  assert.equal(formatBytes(4_400_000), '4,4 MB');
  assert.equal(formatBytes(312_000_000), '312 MB');
  assert.equal(formatBytes(1_500_000_000), '1,5 GB');
  assert.equal(formatBytes(undefined), '');
});

test('saem só as capas que não estão no catálogo nem nas listas', async () => {
  const store = fakeStore();
  const fetchImpl = async () => ok;
  await keepCovers(['/fica.jpg', '/saiu.jpg'], { fetchImpl, store });
  (await store.open(BROWSED)).put(coverUrl('/saiu2.jpg'), ok);
  assert.equal(await pruneCovers(['/fica.jpg'], { store }), 2);
  assert.deepEqual([...store.boxes.get(KEPT).keys()], [coverUrl('/fica.jpg')]);
  assert.equal(store.boxes.get(BROWSED).size, 0);
});
