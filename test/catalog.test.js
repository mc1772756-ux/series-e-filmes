import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalog, createClient } from '../scripts/catalog-lib.mjs';

function fakeGet(catalog) {
  return async (path, params = {}) => {
    if (path === '/genre/tv/list') return { genres: [{ id: 18, name: 'Drama' }] };
    if (path === '/watch/providers/tv') {
      return { results: [{ provider_id: 8, provider_name: 'Netflix' }, ...(params.watch_region === 'US' ? [{ provider_id: 344, provider_name: 'Rakuten Viki' }] : [])] };
    }
    if (path.endsWith('/external_ids')) return { imdb_id: 'tt' + path.split('/')[2] };
    const found = catalog.filter((s) => s.country === params.with_origin_country
      && params.with_watch_providers.split('|').includes(String(s.provider)));
    return { total_pages: 1, results: found.map((s) => ({
      id: s.id, name: params.language === 'pt-BR' ? s.name : s.english, original_name: s.name,
      first_air_date: '2024-05-01', genre_ids: [18], poster_path: null,
    })) };
  };
}

const netflix = { id: 1, provider: 8, country: 'KR', name: '사랑', english: 'Love' };
const viki = { id: 2, provider: 344, country: 'CN', name: 'Amor', english: 'Love 2' };

test('usa título legível, marca Viki não confirmado e novidades', async () => {
  const first = await buildCatalog(fakeGet([netflix]), { shows: [] }, new Date('2026-12-01'));
  assert.equal(first.shows[0].title, 'Love');
  assert.equal(first.shows[0].firstSeen, null);
  assert.equal(first.shows[0].imdbId, 'tt1');

  const second = await buildCatalog(fakeGet([netflix, viki]), first, new Date('2026-12-08'));
  const added = second.shows.find((s) => s.tmdbId === 2);
  assert.deepEqual(added.platforms, []);
  assert.deepEqual(added.unconfirmed, ['viki']);
  assert.equal(added.firstSeen, '2026-12-08');
  assert.ok(second.missingInBrazil.includes('viki'));
});

test('não apaga o catálogo quando a fonte vem vazia', async () => {
  await assert.rejects(buildCatalog(fakeGet([]), { shows: [{ id: 'tmdb-9' }] }), /Catálogo suspeito/);
});

test('repete após limite de consultas e não mostra a chave no erro', async () => {
  let calls = 0;
  const get = createClient('segredo', async () => (++calls === 1 ? { ok: false, status: 429 } : { ok: false, status: 401 }), async () => {});
  await assert.rejects(get('/x'), (e) => e.message.includes('401') && !e.message.includes('segredo'));
  assert.equal(calls, 2);
});

test('recusa quando uma plataforma some', async () => {
  const previous = { shows: [{ id: 'tmdb-9', platforms: ['disney'] }] };
  await assert.rejects(buildCatalog(fakeGet([netflix]), previous), /disney caiu/);
});

test('atualizar o catálogo não apaga as notas', async () => {
  const first = await buildCatalog(fakeGet([netflix]), { shows: [] }, new Date('2026-12-01'));
  Object.assign(first.shows[0], { imdb: '8.0', rt: null, ratingsAt: '2026-12-01' });
  const second = await buildCatalog(fakeGet([netflix]), first, new Date('2026-12-08'));
  assert.deepEqual([second.shows[0].imdb, second.shows[0].rt, second.shows[0].ratingsAt], ['8.0', null, '2026-12-01']);
});

test('guarda sinopse e palavras-chave, sem buscar de novo', async () => {
  const base = fakeGet([netflix]);
  let asked = 0;
  const get = async (path, params) => {
    if (path.endsWith('/keywords')) { asked++; return { results: [{ name: 'time travel' }] }; }
    const data = await base(path, params);
    if (path === '/discover/tv') for (const r of data.results) r.overview = params.language === 'pt-BR' ? '' : 'In English';
    return data;
  };
  const first = await buildCatalog(get, { shows: [] }, new Date('2026-12-01'));
  assert.deepEqual(first.details['tmdb-1'], { o: 'In English', k: ['time travel'] });
  await buildCatalog(get, first, new Date('2026-12-08'), first.details);
  assert.equal(asked, 1);
});
