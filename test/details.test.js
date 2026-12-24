import test from 'node:test';
import assert from 'node:assert/strict';
import { addDetails, parseDetails } from '../scripts/details-lib.mjs';

const answer = {
  seasons: [
    { season_number: 2, episode_count: 10 },
    { season_number: 0, episode_count: 3 },
    { season_number: 1, episode_count: 12 },
  ],
  episode_run_time: [],
  last_episode_to_air: { runtime: 65 },
  keywords: { results: [{ id: 1, name: 'time travel' }] },
  created_by: [{ id: 30, name: 'Criadora', profile_path: null }],
  aggregate_credits: {
    cast: [{ id: 10, name: 'Atriz', profile_path: '/a.jpg' }],
    crew: [
      {
        id: 20,
        name: 'Diretor',
        department: 'Directing',
        jobs: [{ job: 'Director' }],
      },
      {
        id: 21,
        name: 'Assistente',
        department: 'Directing',
        jobs: [{ job: 'Assistant Director' }],
      },
      {
        id: 30,
        name: 'Criadora',
        department: 'Writing',
        jobs: [{ job: 'Writer' }],
      },
    ],
  },
};

test('lê temporadas, duração, temas e créditos', () => {
  const found = parseDetails(answer);
  assert.deepEqual(found.show, {
    themes: ['time travel'],
    seasons: [12, 10],
    episodes: 22,
    runtime: 65,
  });
  assert.deepEqual(found.credits, {
    cast: [10],
    directors: [20],
    writers: [30],
  });
  assert.deepEqual(Object.keys(found.people), ['10', '20', '30']);
  assert.deepEqual(found.people[10], { name: 'Atriz', photo: '/a.jpg' });
});

test('resposta vazia vira listas vazias', () => {
  assert.deepEqual(parseDetails({}).show, {
    themes: [],
    seasons: [],
    episodes: null,
    runtime: null,
  });
});

test('falha mantém o que já havia, e série antiga completa não é consultada de novo', async () => {
  const shows = [
    { id: 'tmdb-1', tmdbId: 1, year: 2010, seasons: [16] },
    { id: 'tmdb-2', tmdbId: 2, year: 2026, seasons: [8] },
    { id: 'tmdb-3', tmdbId: 3, year: 2010 },
  ];
  const before = { cast: [5], directors: [], writers: [] };
  const previous = {
    people: {
      5: { name: 'Antigo', photo: null },
      6: { name: 'Sobrando', photo: null },
    },
    shows: {
      'tmdb-1': before,
      'tmdb-2': before,
      'tmdb-fora': { cast: [6], directors: [], writers: [] },
    },
  };
  const asked = [];
  const result = await addDetails(
    async (path) => {
      asked.push(path);
      if (path === '/tv/2') throw new Error('fora do ar');
      return answer;
    },
    shows,
    previous,
    new Date('2026-12-23'),
  );
  assert.deepEqual(asked.sort(), ['/tv/2', '/tv/3']);
  assert.equal(result.failed, 1);
  assert.deepEqual(result.people.shows['tmdb-2'], before);
  assert.deepEqual(shows[1].seasons, [8]);
  assert.deepEqual(shows[2].seasons, [12, 10]);
  assert.equal(result.people.shows['tmdb-fora'], undefined);
  assert.equal(result.people.people[6], undefined);
  assert.equal(result.people.people[5].name, 'Antigo');
});

test('temporada sem episódios não muda o número das seguintes', () => {
  const season = (n, count) => ({ season_number: n, episode_count: count });
  assert.deepEqual(
    parseDetails({ seasons: [season(1, 10), season(3, 8)] }).show.seasons,
    [10, 0, 8],
  );
  assert.deepEqual(
    parseDetails({ seasons: [season(2024, 4), season(2025, 6)] }).show.seasons,
    [4, 6],
  );
});
