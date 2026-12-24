import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addRatings,
  pickShows,
  syncMemory,
  DAILY_BUDGET,
  REFRESH_SHARE,
} from '../scripts/ratings-lib.mjs';

const now = new Date('2026-12-23');
const reply = (data) => async () => ({ json: async () => data });

test('escolhe quem nunca foi consultado e as notas vencidas', () => {
  const shows = [
    { imdbId: 'a', ratingsAt: '2026-12-20' },
    { imdbId: 'b', imdb: '7.0', ratingsAt: '2026-10-01' },
    { imdbId: 'c', year: 2020 },
    { imdbId: 'd', year: 2025 },
    { imdbId: null },
  ];
  assert.deepEqual(
    pickShows(shows, now).map((s) => s.imdbId),
    ['d', 'c', 'b'],
  );
});

test('guarda as notas e para no limite diário', async () => {
  const shows = [
    { imdbId: 'a', year: 2025 },
    { imdbId: 'b', year: 2020 },
  ];
  let calls = 0;
  const fetchImpl = async () => ({
    json: async () =>
      ++calls === 1
        ? { Response: 'True', imdbRating: '8.1', Ratings: [] }
        : { Response: 'False', Error: 'Request limit reached!' },
  });
  assert.equal(await addRatings(shows, 'k', fetchImpl, now), 1);
  assert.deepEqual(
    [shows[0].imdb, shows[0].rt, shows[0].ratingsAt],
    ['8.1', null, '2026-12-23'],
  );
  assert.equal(shows[1].ratingsAt, undefined);
});

test('chave recusada falha sem mostrar a chave', async () => {
  await assert.rejects(
    addRatings(
      [{ imdbId: 'a' }],
      'segredo',
      reply({ Response: 'False', Error: 'Invalid API key!' }),
      now,
    ),
    (e) => /recusou/.test(e.message) && !e.message.includes('segredo'),
  );
});

test('falha de rede em tudo é erro', async () => {
  const shows = Array.from({ length: 12 }, (_, i) => ({ imdbId: String(i) }));
  await assert.rejects(
    addRatings(
      shows,
      'k',
      async () => {
        throw new Error('rede');
      },
      now,
    ),
    /nenhuma consulta/,
  );
});

test('doramas pendentes vêm antes, depois os mais populares', () => {
  const shows = [
    { imdbId: 'filme', country: 'US', popularity: 900 },
    { imdbId: 'dorama-pouco', country: 'KR', popularity: 1 },
    { imdbId: 'dorama-muito', country: 'JP', popularity: 50 },
    { imdbId: 'filme-pouco', country: 'US', popularity: 2 },
    { imdbId: 'anime', country: 'JP', dorama: false, popularity: 500 },
  ];
  assert.deepEqual(
    pickShows(shows, now).map((s) => s.imdbId),
    ['dorama-muito', 'dorama-pouco', 'filme', 'anime', 'filme-pouco'],
  );
});

test('título sem nota espera mais, menos se for lançamento', () => {
  const shows = [
    {
      imdbId: 'velho-sem-nota',
      imdb: null,
      rt: null,
      year: 2010,
      ratingsAt: '2026-10-01',
    },
    {
      imdbId: 'muito-velho-sem-nota',
      imdb: null,
      rt: null,
      year: 2010,
      ratingsAt: '2026-01-01',
    },
    {
      imdbId: 'novo-sem-nota',
      imdb: null,
      rt: null,
      year: 2026,
      ratingsAt: '2026-10-01',
    },
    { imdbId: 'com-nota', imdb: '8.0', year: 2010, ratingsAt: '2026-10-01' },
  ];
  assert.deepEqual(
    pickShows(shows, now)
      .map((s) => s.imdbId)
      .sort(),
    ['com-nota', 'muito-velho-sem-nota', 'novo-sem-nota'],
  );
});

test('com muitos pendentes, uma parte do dia ainda renova notas antigas', () => {
  const fresh = Array.from({ length: 2000 }, (_, i) => ({ imdbId: `n${i}` }));
  const old = Array.from({ length: 500 }, (_, i) => ({
    imdbId: `v${i}`,
    imdb: '7.0',
    ratingsAt: '2026-01-01',
  }));
  const picked = pickShows([...fresh, ...old], now);
  assert.equal(picked.length, DAILY_BUDGET);
  assert.equal(picked.filter((s) => s.ratingsAt).length, REFRESH_SHARE);
  assert.equal(pickShows(old, now).length, 500);
});

test('o mesmo código do IMDb é consultado uma vez só', async () => {
  const shows = [{ imdbId: 'a' }, { imdbId: 'a' }];
  assert.equal(
    await addRatings(
      shows,
      'k',
      reply({ Response: 'True', imdbRating: '7.5' }),
      now,
    ),
    1,
  );
  assert.deepEqual(
    shows.map((s) => s.imdb),
    ['7.5', '7.5'],
  );
});

test('a memória devolve a nota de quem saiu do catálogo e voltou', () => {
  const memory = {};
  syncMemory(
    [{ imdbId: 'a', imdb: '8.0', rt: null, ratingsAt: '2026-12-01' }],
    memory,
  );
  const back = [{ imdbId: 'a' }, { imdbId: null }];
  assert.equal(syncMemory(back, memory), 1);
  assert.deepEqual([back[0].imdb, back[0].ratingsAt], ['8.0', '2026-12-01']);
  assert.equal(syncMemory(back, memory), 0);
  syncMemory([{ imdbId: 'a', imdb: '8.2', ratingsAt: '2026-12-20' }], memory);
  assert.deepEqual(memory.a, ['8.2', null, '2026-12-20']);
});

test('limite já esgotado termina sem erro e sem gastar mais', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls++;
    return {
      json: async () => ({
        Response: 'False',
        Error: 'Request limit reached!',
      }),
    };
  };
  assert.equal(
    await addRatings([{ imdbId: 'a' }, { imdbId: 'b' }], 'k', fetchImpl, now),
    0,
  );
  assert.equal(calls, 1);
});

test('erro do OMDb em alguns títulos não trava a fila nem apaga a nota antiga', async () => {
  const shows = Array.from({ length: 15 }, (_, i) => ({
    imdbId: `ruim${i}`,
    popularity: 100 - i,
  }));
  shows[0] = { imdbId: 'ruim0', imdb: '6.0', ratingsAt: '2026-01-01' };
  shows.push({ imdbId: 'bom' });
  const fetchImpl = async (url) => ({
    json: async () =>
      url.includes('i=bom')
        ? { Response: 'True', imdbRating: '9.0' }
        : { Response: 'False', Error: 'Error getting data.' },
  });
  assert.equal(await addRatings(shows, 'k', fetchImpl, now), 16);
  assert.equal(shows.at(-1).imdb, '9.0');
  assert.deepEqual([shows[0].imdb, shows[0].ratingsAt], ['6.0', '2026-12-23']);
  assert.equal(pickShows(shows, now).length, 0);
});

test('OMDb fora do ar respondendo erro não marca nada', async () => {
  const shows = Array.from({ length: 80 }, (_, i) => ({ imdbId: String(i) }));
  await assert.rejects(
    addRatings(
      shows,
      'k',
      reply({ Response: 'False', Error: 'Error getting data.' }),
      now,
    ),
    /nenhuma consulta/,
  );
  assert.ok(shows.every((s) => !s.ratingsAt));
});

test('chave recusada no meio guarda o que já veio', async () => {
  let calls = 0;
  const fetchImpl = async () => ({
    json: async () =>
      ++calls === 1
        ? { Response: 'True', imdbRating: '7.0' }
        : { Response: 'False', Error: 'Invalid API key!' },
  });
  assert.equal(
    await addRatings([{ imdbId: 'a' }, { imdbId: 'b' }], 'k', fetchImpl, now),
    1,
  );
});

test('limite que acaba depois de vários erros termina sem erro', async () => {
  let calls = 0;
  const fetchImpl = async () => ({
    json: async () => ({
      Response: 'False',
      Error: ++calls > 20 ? 'Request limit reached!' : 'Error getting data.',
    }),
  });
  const shows = Array.from({ length: 30 }, (_, i) => ({ imdbId: String(i) }));
  assert.equal(await addRatings(shows, 'k', fetchImpl, now), 0);
});
