import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCatalog,
  createClient,
  discover,
} from '../scripts/catalog-lib.mjs';

function fakeGet(catalog) {
  return async (path, params = {}) => {
    if (path.startsWith('/genre/'))
      return {
        genres: [
          { id: 18, name: 'Drama' },
          { id: 16, name: 'Animação' },
        ],
      };
    if (path.startsWith('/watch/providers/')) {
      return {
        results: [
          { provider_id: 8, provider_name: 'Netflix' },
          ...(params.watch_region === 'US'
            ? [{ provider_id: 344, provider_name: 'Rakuten Viki' }]
            : []),
        ],
      };
    }
    const movie = path === '/discover/movie';
    const found = catalog.filter(
      (s) =>
        Boolean(s.movie) === movie &&
        params.with_watch_providers.split('|').includes(String(s.provider)),
    );
    const english = params.language === 'en-US';
    return {
      total_pages: 1,
      results: found.map((s) => ({
        id: s.id,
        genre_ids: s.genres ?? [18],
        poster_path: null,
        popularity: 7.6,
        ...(movie
          ? {
              title: english ? s.english : s.name,
              original_title: s.name,
              release_date: '2020-02-02',
            }
          : {
              name: english ? s.english : s.name,
              original_name: s.name,
              first_air_date: '2024-05-01',
              origin_country: [s.country],
            }),
      })),
    };
  };
}

const netflix = {
  id: 1,
  provider: 8,
  country: 'KR',
  name: '사랑',
  english: 'Love',
};
const viki = {
  id: 2,
  provider: 344,
  country: 'CN',
  name: 'Amor',
  english: 'Love 2',
};
const movie = {
  id: 1,
  provider: 8,
  movie: true,
  name: 'Filme',
  english: 'Movie',
};
const american = {
  id: 3,
  provider: 8,
  country: 'US',
  name: 'Show',
  english: 'Show',
};
const anime = {
  id: 4,
  provider: 8,
  country: 'JP',
  name: 'Anime',
  english: 'Anime',
  genres: [16],
};

test('usa título legível, marca Viki não confirmado e novidades', async () => {
  const first = await buildCatalog(
    fakeGet([netflix]),
    { shows: [] },
    new Date('2026-12-01'),
  );
  assert.equal(first.shows[0].title, 'Love');
  assert.equal(first.shows[0].firstSeen, null);
  assert.equal(first.shows[0].popularity, 8);

  const second = await buildCatalog(
    fakeGet([netflix, viki]),
    first,
    new Date('2026-12-08'),
  );
  const added = second.shows.find((s) => s.tmdbId === 2);
  assert.deepEqual(added.platforms, []);
  assert.deepEqual(added.unconfirmed, ['viki']);
  assert.equal(added.firstSeen, '2026-12-08');
  assert.ok(second.missingInBrazil.includes('viki'));
  assert.ok(!second.missingInBrazil.includes('netflix'));
});

test('filme e série com o mesmo número têm ids diferentes; só série asiática sem animação é dorama', async () => {
  const { shows } = await buildCatalog(
    fakeGet([netflix, movie, american, anime]),
    { shows: [] },
    new Date('2026-12-01'),
  );
  assert.deepEqual(
    shows.map((s) => [s.id, s.type, s.dorama, s.country]),
    [
      ['tmdb-m1', 'movie', false, null],
      ['tmdb-1', 'tv', true, 'KR'],
      ['tmdb-3', 'tv', false, 'US'],
      ['tmdb-4', 'tv', false, 'JP'],
    ],
  );
  assert.equal(shows[0].year, 2020);
});

test('na primeira carga de filmes e outras séries, eles não aparecem como novos', async () => {
  const previous = {
    shows: [{ id: 'tmdb-1', type: 'tv', dorama: true, platforms: ['netflix'] }],
  };
  const { shows } = await buildCatalog(
    fakeGet([netflix, movie, american]),
    previous,
    new Date('2026-12-08'),
  );
  assert.deepEqual(
    shows.map((s) => s.firstSeen),
    [null, null, null],
  );
});

test('não apaga o catálogo quando a fonte vem vazia', async () => {
  await assert.rejects(
    buildCatalog(fakeGet([]), { shows: [{ id: 'tmdb-9' }] }),
    /Catálogo suspeito/,
  );
});

test('recusa quando os filmes somem', async () => {
  const previous = { shows: [{ id: 'tmdb-m9', type: 'movie', dorama: false }] };
  await assert.rejects(buildCatalog(fakeGet([netflix]), previous), /0 filmes/);
});

test('busca acima do limite de páginas é repartida por data', async () => {
  const ranges = [];
  const get = async (path, params) => {
    const [from, to] = [
      params['primary_release_date.gte'],
      params['primary_release_date.lte'],
    ];
    if (from === '2000-01-01' && to === '2000-01-04')
      return { total_pages: 501, results: [] };
    ranges.push([from, to]);
    return { total_pages: 2, results: [{ id: `${from}/${params.page}` }] };
  };
  const results = await discover(get, 'movie', {}, '2000-01-01', '2000-01-04');
  assert.equal(results.length, 4);
  assert.deepEqual(
    [...new Set(ranges.map((r) => r.join(' ')))],
    ['2000-01-01 2000-01-02', '2000-01-03 2000-01-04'],
  );
});

test('repete após limite de consultas e não mostra a chave no erro', async () => {
  let calls = 0;
  const get = createClient(
    'segredo',
    async () =>
      ++calls === 1 ? { ok: false, status: 429 } : { ok: false, status: 401 },
    async () => {},
  );
  await assert.rejects(
    get('/x'),
    (e) => e.message.includes('401') && !e.message.includes('segredo'),
  );
  assert.equal(calls, 2);
});

test('recusa quando uma plataforma some', async () => {
  const previous = { shows: [{ id: 'tmdb-9', platforms: ['disney'] }] };
  await assert.rejects(
    buildCatalog(fakeGet([netflix]), previous),
    /disney caiu/,
  );
});

test('atualizar o catálogo não apaga notas, código do IMDb nem o país do filme', async () => {
  const first = await buildCatalog(
    fakeGet([movie]),
    { shows: [] },
    new Date('2026-12-01'),
  );
  Object.assign(first.shows[0], {
    imdbId: 'tt9',
    imdb: '8.0',
    rt: null,
    ratingsAt: '2026-12-01',
    country: 'FR',
  });
  const [again] = (
    await buildCatalog(fakeGet([movie]), first, new Date('2026-12-08'))
  ).shows;
  assert.deepEqual(
    [again.imdbId, again.imdb, again.ratingsAt, again.country],
    ['tt9', '8.0', '2026-12-01', 'FR'],
  );
});

test('guarda a sinopse, em inglês quando falta a portuguesa', async () => {
  const base = fakeGet([netflix]);
  const get = async (path, params) => {
    const data = await base(path, params);
    if (path === '/discover/tv')
      for (const r of data.results)
        r.overview = params.language === 'pt-BR' ? '' : 'In English';
    return data;
  };
  const catalog = await buildCatalog(
    get,
    { shows: [] },
    new Date('2026-12-01'),
  );
  assert.deepEqual(catalog.overviews['tmdb-1'], { o: 'In English' });
});

test('título que sumiu fica uma rodada e sai na seguinte', async () => {
  const other = {
    id: 7,
    provider: 8,
    country: 'US',
    name: 'Outra',
    english: 'Other',
  };
  const first = await buildCatalog(
    fakeGet([netflix, other, american]),
    { shows: [] },
    new Date('2026-12-01'),
  );
  const second = await buildCatalog(
    fakeGet([netflix, american]),
    first,
    new Date('2026-12-08'),
  );
  assert.equal(
    second.shows.find((s) => s.id === 'tmdb-7').missingSince,
    '2026-12-08',
  );
  const third = await buildCatalog(
    fakeGet([netflix, american]),
    second,
    new Date('2026-12-15'),
  );
  assert.deepEqual(
    third.shows.map((s) => s.id),
    ['tmdb-1', 'tmdb-3'],
  );
  const back = await buildCatalog(
    fakeGet([netflix, other, american]),
    second,
    new Date('2026-12-15'),
  );
  assert.equal(
    back.shows.find((s) => s.id === 'tmdb-7').missingSince,
    undefined,
  );
});
