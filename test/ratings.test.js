import test from 'node:test';
import assert from 'node:assert/strict';
import { addRatings, pickShows } from '../scripts/ratings-lib.mjs';

const now = new Date('2026-12-23');
const reply = (data) => async () => ({ json: async () => data });

test('escolhe quem nunca foi consultado e as notas vencidas', () => {
  const shows = [
    { imdbId: 'a', ratingsAt: '2026-12-20' }, { imdbId: 'b', ratingsAt: '2026-10-01' },
    { imdbId: 'c', year: 2020 }, { imdbId: 'd', year: 2025 }, { imdbId: null },
  ];
  assert.deepEqual(pickShows(shows, now).map((s) => s.imdbId), ['d', 'c', 'b']);
});

test('guarda as notas e para no limite diário', async () => {
  const shows = [{ imdbId: 'a', year: 2025 }, { imdbId: 'b', year: 2020 }];
  let calls = 0;
  const fetchImpl = async () => ({ json: async () => (++calls === 1
    ? { Response: 'True', imdbRating: '8.1', Ratings: [] }
    : { Response: 'False', Error: 'Request limit reached!' }) });
  assert.equal(await addRatings(shows, 'k', fetchImpl, now), 1);
  assert.deepEqual([shows[0].imdb, shows[0].rt, shows[0].ratingsAt], ['8.1', null, '2026-12-23']);
  assert.equal(shows[1].ratingsAt, undefined);
});

test('chave recusada falha sem mostrar a chave', async () => {
  await assert.rejects(addRatings([{ imdbId: 'a' }], 'segredo', reply({ Response: 'False', Error: 'Invalid API key!' }), now),
    (e) => /recusou/.test(e.message) && !e.message.includes('segredo'));
});

test('falha de rede em tudo é erro', async () => {
  const shows = Array.from({ length: 12 }, (_, i) => ({ imdbId: String(i) }));
  await assert.rejects(addRatings(shows, 'k', async () => { throw new Error('rede'); }, now), /nenhuma consulta/);
});
