import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { addDetails, parseMovie } from '../scripts/details-lib.mjs';
import { readDetails, readJson, readLists, writeDetails, writeLists } from '../scripts/store-lib.mjs';

const movie = {
  runtime: 120, origin_country: ['FR'], external_ids: { imdb_id: 'tt5' },
  keywords: { keywords: [{ name: 'heist' }] },
  credits: {
    cast: [{ id: 1, name: 'Atriz' }],
    crew: [{ id: 2, name: 'Diretor', job: 'Director', department: 'Directing' }, { id: 3, name: 'Roteirista', job: 'Screenplay', department: 'Writing' }],
  },
};

test('lê elenco, direção e duração de filme', () => {
  const found = parseMovie(movie);
  assert.deepEqual(found.show, { themes: ['heist'], runtime: 120 });
  assert.deepEqual(found.credits, { cast: [1], directors: [2], writers: [3] });
});

test('detalhes de filme trazem código do IMDb e país, e não são consultados de novo', async () => {
  const shows = [{ id: 'tmdb-m5', tmdbId: 5, type: 'movie', year: 2001, country: null }];
  const paths = [];
  const get = async (path) => { paths.push(path); return movie; };
  const first = await addDetails(get, shows, undefined, new Date('2026-12-23'));
  assert.deepEqual([shows[0].imdbId, shows[0].country], ['tt5', 'FR']);
  await addDetails(get, shows, first.people, new Date('2026-12-23'));
  assert.deepEqual(paths, ['/movie/5']);
});

test('grava e relê listas e detalhes sem misturar doramas, séries e filmes', async (t) => {
  const path = await mkdtemp(join(tmpdir(), 'catalogo-'));
  t.after(() => rm(path, { recursive: true, force: true }));
  const dir = pathToFileURL(path + '/');
  const shows = [
    { id: 'tmdb-1', tmdbId: 1, type: 'tv', dorama: true },
    { id: 'tmdb-129', tmdbId: 129, type: 'tv', dorama: false },
    { id: 'tmdb-m1', tmdbId: 1, type: 'movie', dorama: false },
  ];
  const credits = {
    people: { 7: { name: 'A' }, 8: { name: 'B' } },
    shows: { 'tmdb-1': { cast: [7], directors: [], writers: [] }, 'tmdb-m1': { cast: [8], directors: [], writers: [] } },
  };
  await writeLists({ shows, updatedAt: 'x', missingInBrazil: [] }, dir);
  await writeDetails(shows, credits, { 'tmdb-1': { o: 'um' }, 'tmdb-m1': { o: 'filme' } }, dir);

  assert.deepEqual((await readJson('catalog.json', undefined, dir)).shows.map((s) => s.id), ['tmdb-1']);
  assert.deepEqual((await readJson('filmes.json', undefined, dir)).shows.map((s) => s.id), ['tmdb-m1']);
  assert.equal((await readLists(dir)).shows.length, 3);
  const shard = await readJson('detalhes/1.json', undefined, dir);
  assert.deepEqual(Object.keys(shard.shows).sort(), ['tmdb-1', 'tmdb-129', 'tmdb-m1']);
  assert.equal(shard.shows['tmdb-m1'].o, 'filme');
  assert.deepEqual(Object.keys((await readJson('people.json', undefined, dir)).people), ['7']);
  assert.deepEqual(Object.keys(await readJson('sinopses.json', undefined, dir)), ['tmdb-1']);
  const again = await readDetails(dir);
  assert.deepEqual(again.shows['tmdb-m1'].cast, [8]);
  assert.equal(again.shows['tmdb-129'], undefined);
});
