import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { addDetails, parseMovie } from '../scripts/details-lib.mjs';
import {
  readDetails,
  readJson,
  readLists,
  writeDetails,
  writeLists,
} from '../scripts/store-lib.mjs';
import { writeManifest } from '../scripts/manifest-lib.mjs';
import {
  loadCredits,
  loadSynopses,
  readDataJson,
  syncData,
} from '../public/dados.js';

const movie = {
  runtime: 120,
  origin_country: ['FR'],
  external_ids: { imdb_id: 'tt5' },
  keywords: { keywords: [{ name: 'heist' }] },
  credits: {
    cast: [{ id: 1, name: 'Atriz' }],
    crew: [
      { id: 2, name: 'Diretor', job: 'Director', department: 'Directing' },
      { id: 3, name: 'Roteirista', job: 'Screenplay', department: 'Writing' },
    ],
  },
};

test('lê elenco, direção e duração de filme', () => {
  const found = parseMovie(movie);
  assert.deepEqual(found.show, { themes: ['heist'], runtime: 120 });
  assert.deepEqual(found.credits, { cast: [1], directors: [2], writers: [3] });
});

test('detalhes de filme trazem código do IMDb e país, e não são consultados de novo', async () => {
  const shows = [
    { id: 'tmdb-m5', tmdbId: 5, type: 'movie', year: 2001, country: null },
  ];
  const paths = [];
  const get = async (path) => {
    paths.push(path);
    return movie;
  };
  const first = await addDetails(get, shows, undefined, new Date('2026-12-23'));
  assert.deepEqual([shows[0].imdbId, shows[0].country], ['tt5', 'FR']);
  await addDetails(get, shows, first.people, new Date('2026-12-23'));
  assert.deepEqual(paths, ['/movie/5']);
});

async function folder(t) {
  const path = await mkdtemp(join(tmpdir(), 'catalogo-'));
  t.after(() => rm(path, { recursive: true, force: true }));
  return pathToFileURL(path + '/');
}

const shows = [
  { id: 'tmdb-1', tmdbId: 1, type: 'tv', dorama: true },
  { id: 'tmdb-20000', tmdbId: 20000, type: 'tv', dorama: false },
  { id: 'tmdb-m1', tmdbId: 1, type: 'movie', dorama: false },
];
const credits = {
  people: { 7: { name: 'A' }, 72: { name: 'B' }, 9: { name: 'Sobrando' } },
  shows: {
    'tmdb-1': { cast: [7], directors: [], writers: [] },
    'tmdb-m1': { cast: [72, 7], directors: [], writers: [] },
  },
};
const texts = { 'tmdb-1': 'um', 'tmdb-20000': 'outra', 'tmdb-m1': 'filme' };

test('grava e relê listas e detalhes sem misturar doramas, séries e filmes', async (t) => {
  const dir = await folder(t);
  await writeFile(
    new URL('people.json', dir),
    JSON.stringify({ people: {}, shows: {} }),
  );
  await writeLists({ shows, updatedAt: 'x', missingInBrazil: [] }, dir);
  await writeDetails(shows, credits, texts, dir);

  assert.deepEqual(
    (await readJson('catalog.json', undefined, dir)).shows.map((s) => s.id),
    ['tmdb-1'],
  );
  assert.deepEqual(
    (await readJson('filmes.json', undefined, dir)).shows.map((s) => s.id),
    ['tmdb-m1'],
  );
  assert.equal((await readLists(dir)).shows.length, 3);
  assert.deepEqual(await readJson('sinopses/2.json', undefined, dir), {
    'tmdb-20000': 'outra',
  });
  assert.deepEqual(
    Object.keys(await readJson('pessoas/8.json', undefined, dir)),
    ['72'],
  );
  assert.ok(!(await readdir(dir)).includes('people.json'));
  const again = await readDetails(dir);
  assert.deepEqual(again.shows['tmdb-m1'].cast, [72, 7]);
  assert.deepEqual(Object.keys(again.people).sort(), ['7', '72']);
  assert.equal(again.overviews['tmdb-m1'], 'filme');
});

test('o celular baixa só o que mudou, apaga o que saiu e lê sem internet', async (t) => {
  const dir = await folder(t);
  await writeDetails(shows, credits, texts, dir);
  await writeManifest(dir);

  const store = new Map();
  const cache = {
    match: async (key) => store.get(key)?.clone(),
    put: async (key, res) => {
      store.set(key, res);
    },
    delete: async (key) => store.delete(key),
  };
  let online = true;
  const asked = [];
  t.mock.method(globalThis, 'fetch', async (address) => {
    if (!online) throw new Error('sem internet');
    // A marca do arquivo vai depois do "?".
    const [path] = address.split('?');
    asked.push(path);
    const body = await readFile(new URL(path.slice('data/'.length), dir)).catch(
      () => null,
    );
    return new Response(body, { status: body ? 200 : 404 });
  });
  globalThis.caches = { open: async () => cache };
  t.after(() => {
    delete globalThis.caches;
  });

  assert.equal((await syncData()).failed, 0);
  asked.length = 0;
  await writeDetails(
    shows.slice(0, 2),
    credits,
    { ...texts, 'tmdb-1': 'novo' },
    dir,
  );
  await writeManifest(dir);
  await syncData();
  assert.ok(asked.includes('data/sinopses/0.json'));
  assert.ok(!asked.includes('data/sinopses/2.json'));
  assert.ok(!store.has('data/pessoas/8.json'));

  online = false;
  assert.equal(await syncData(), null);
  // Catálogo ainda no formato antigo: sinopse e elenco vêm dos arquivos únicos.
  store.set(
    'data/sinopses.json',
    new Response(JSON.stringify({ 'tmdb-30000': { o: 'antiga' } })),
  );
  store.set(
    'data/people.json',
    new Response(
      JSON.stringify({
        people: { 5: { name: 'Z' } },
        shows: { 'tmdb-30000': { cast: [5] } },
      }),
    ),
  );
  assert.equal((await loadSynopses(['tmdb-30000']))['tmdb-30000'].o, 'antiga');
  assert.equal((await loadCredits(['tmdb-30000'])).people[5].name, 'Z');
  assert.deepEqual(await loadSynopses(['tmdb-1', 'manual-5']), {
    'tmdb-1': { o: 'novo' },
  });
  assert.equal((await loadCredits(['tmdb-1'])).people[7].name, 'A');
  assert.deepEqual(await readDataJson('nada.json', 'padrão'), 'padrão');
});

test('o que a tela já baixou não é baixado de novo', async (t) => {
  const dir = await folder(t);
  await writeDetails(shows, credits, texts, dir);
  await writeManifest(dir);

  const store = new Map();
  const cache = {
    match: async (key) => store.get(key)?.clone(),
    put: async (key, res) => {
      store.set(key, res);
    },
    delete: async (key) => store.delete(key),
  };
  const asked = [];
  t.mock.method(globalThis, 'fetch', async (address) => {
    const [path] = address.split('?');
    asked.push(path);
    return new Response(await readFile(new URL(path.slice(5), dir)));
  });
  globalThis.caches = { open: async () => cache };
  t.after(() => {
    delete globalThis.caches;
  });

  // Um igual ao do servidor e um velho.
  await readDataJson('sinopses/0.json');
  const current = await readFile(new URL('sinopses/2.json', dir), 'utf8');
  store.set(
    'data/sinopses/2.json',
    new Response(current.replace('outra', 'velha')),
  );
  asked.length = 0;
  assert.equal((await syncData()).failed, 0);
  assert.ok(!asked.includes('data/sinopses/0.json'));
  assert.ok(asked.includes('data/sinopses/2.json'));
  // Ficou registrado: na próxima abertura nada é pedido.
  asked.length = 0;
  await syncData();
  assert.deepEqual(asked, ['data/manifest.json']);
});

test('o corte de temas guarda os que viram categoria', async () => {
  const names = [
    'a',
    'b',
    'c',
    'd',
    'e',
    'f',
    'g',
    'h',
    'i',
    'zombie',
    'romance',
  ];
  const list = [{ id: 'tmdb-m5', tmdbId: 5, type: 'movie' }];
  await addDetails(
    async () => ({
      ...movie,
      keywords: { keywords: names.map((name) => ({ name })) },
    }),
    list,
  );
  assert.deepEqual(list[0].themes, [
    'zombie',
    'romance',
    'a',
    'b',
    'c',
    'd',
    'e',
    'f',
  ]);
});
