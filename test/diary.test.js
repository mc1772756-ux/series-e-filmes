import test from 'node:test';
import assert from 'node:assert/strict';
import {
  position,
  airedKeys,
  pendingKeys,
  hasNewEpisode,
  markUpTo,
  unmark,
  releases,
  googleCalendarLink,
  toIcs,
  isDiary,
  mergeDiary,
  toAnnounce,
} from '../public/diary-lib.js';
import { buildEpisodes } from '../scripts/episodes-lib.mjs';

const info = {
  seasons: [3, 4],
  runtime: 60,
  last: { season: 2, episode: 1, date: '2026-12-20' },
  upcoming: [
    { season: 2, episode: 2, date: '2026-12-23' },
    { season: 2, episode: 3, date: '2026-12-27' },
  ],
};
const show = { title: 'Série, com; vírgula' };
const stamp = { at: '2026-12-23T12:00:00.000Z', min: 60 };
const empty = { show, episodes: {} };

test('marcar um episódio marca os anteriores, inclusive temporadas passadas', () => {
  const { entry, added } = markUpTo(empty, info, 2, 2, stamp);
  assert.equal(added, 5);
  assert.deepEqual(Object.keys(entry.episodes), [
    '1x1',
    '1x2',
    '1x3',
    '2x1',
    '2x2',
  ]);
  assert.deepEqual(position(entry), { season: 2, episode: 2 });
});

test('voltar desmarca os posteriores e mantém as datas antigas', () => {
  const first = markUpTo(empty, info, 2, 2, { at: null, min: 60 }).entry;
  const back = markUpTo(first, info, 1, 2, stamp);
  assert.equal(back.removed, 3);
  assert.equal(back.added, 0);
  assert.equal(back.entry.episodes['1x1'].at, null);
  assert.deepEqual(position(unmark(back.entry, 1, 2)), {
    season: 1,
    episode: 1,
  });
});

test('lançados contam as datas que já chegaram', () => {
  assert.equal(airedKeys(info, '2026-12-22').length, 4);
  assert.equal(airedKeys(info, '2026-12-23').length, 5);
  assert.equal(airedKeys(undefined, '2026-12-23').length, 0);
  const entry = markUpTo(empty, info, 1, 3, stamp).entry;
  assert.deepEqual(pendingKeys(entry, info, '2026-12-23'), ['2x1', '2x2']);
});

test('aviso de episódio novo some depois de visto ou de duas semanas', () => {
  assert.equal(hasNewEpisode(empty, info, '2026-12-23'), true);
  assert.equal(
    hasNewEpisode(markUpTo(empty, info, 2, 2, stamp).entry, info, '2026-12-23'),
    false,
  );
  assert.equal(
    hasNewEpisode(empty, { ...info, upcoming: [] }, '2027-02-01'),
    false,
  );
});

test('calendário só tem séries acompanhadas e datas de hoje em diante', () => {
  const list = releases({ a: empty }, { a: info, b: info }, [], '2026-12-24');
  assert.deepEqual(
    list.map((r) => [r.id, r.episode]),
    [['a', 3]],
  );
  const ics = toIcs(list, new Date('2026-12-23T00:00:00Z'));
  assert.match(ics, /DTSTART;VALUE=DATE:20261227\r\nDTEND;VALUE=DATE:20261228/);
  assert.match(ics, /SUMMARY:Série\\, com\\; vírgula: T2 E3/);
  assert.match(ics, /DTSTAMP:20261223T000000Z/);
  assert.ok(
    ics
      .split('\r\n')
      .every((line) => new TextEncoder().encode(line).length <= 75),
  );
  assert.match(googleCalendarLink(list[0]), /dates=20261227%2F20261228/);
});

test('backup do diário é validado e juntado sem perder episódios', () => {
  const mine = { a: markUpTo(empty, info, 1, 2, stamp).entry };
  const theirs = {
    a: markUpTo(empty, info, 1, 1, { at: null, min: null }).entry,
    b: empty,
  };
  assert.equal(isDiary(mine), true);
  assert.equal(isDiary({ a: { show, episodes: { x: {} } } }), false);
  assert.equal(isDiary([]), false);
  const merged = mergeDiary(mine, theirs);
  assert.deepEqual(Object.keys(merged), ['a', 'b']);
  assert.equal(merged.a.episodes['1x1'].at, stamp.at);
  assert.equal(Object.keys(merged.a.episodes).length, 2);
});

test('coleta de datas e mantém o anterior em caso de erro', async () => {
  const get = async (path) => {
    if (path === '/tv/2') throw new Error('falhou');
    if (path === '/tv/3') return { seasons: [] };
    if (path === '/tv/1/season/1')
      return {
        episodes: [
          { season_number: 1, episode_number: 1, air_date: '2026-12-01' },
          { season_number: 1, episode_number: 2, air_date: '2026-12-30' },
        ],
      };
    return {
      last_episode_to_air: {
        season_number: 1,
        episode_number: 1,
        air_date: '2026-12-01',
        runtime: 70,
      },
      next_episode_to_air: {
        season_number: 1,
        episode_number: 2,
        air_date: '2026-12-30',
      },
    };
  };
  const shows = [
    { id: 'a', tmdbId: 1 },
    { id: 'b', tmdbId: 2 },
    { id: 'c', tmdbId: 3 },
  ];
  const result = await buildEpisodes(
    get,
    shows,
    { shows: { b: { last: null, upcoming: [] } } },
    new Date('2026-12-23T12:00:00Z'),
  );
  assert.deepEqual(result.shows.a, {
    last: { season: 1, episode: 1, date: '2026-12-01' },
    upcoming: [{ season: 1, episode: 2, date: '2026-12-30' }],
  });
  assert.deepEqual(result.shows.b, { last: null, upcoming: [] });
  assert.equal(result.shows.c, undefined);
});

test('avisa cada episódio novo uma vez só', () => {
  const diary = { a: { episodes: {} }, b: { episodes: { '1x2': {} } }, c: {} };
  const info = (episode, date) => ({
    last: { season: 1, episode, date },
    upcoming: [],
  });
  const data = {
    a: info(3, '2026-03-09'),
    b: info(2, '2026-03-09'),
    c: info(1, '2026-01-01'),
  };
  const first = toAnnounce(diary, data, {}, '2026-03-10');
  assert.deepEqual(first, [
    { id: 'a', season: 1, episode: 3, date: '2026-03-09' },
  ]);
  assert.deepEqual(toAnnounce(diary, data, { a: '1x3' }, '2026-03-10'), []);
  // Data corrigida para trás não repete; episódio seguinte avisa.
  assert.deepEqual(toAnnounce(diary, data, { a: '1x4' }, '2026-03-10'), []);
  assert.equal(toAnnounce(diary, data, { a: '1x2' }, '2026-03-10').length, 1);
  assert.deepEqual(toAnnounce(diary, data, {}, '2026-03-08'), []);
});
