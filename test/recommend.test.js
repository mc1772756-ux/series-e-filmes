import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  recommend,
  hasTaste,
  addCredits,
  addLikedCredits,
} from '../public/recommend.js';

const show = (id, extra = {}) => ({
  id,
  title: id,
  year: 2020,
  country: 'KR',
  genres: ['Drama'],
  platforms: ['netflix'],
  unconfirmed: [],
  ...extra,
});
const shows = [
  show('amada', { cast: ['Ana'], themes: ['time travel'] }),
  show('mesmo-elenco', { cast: ['Ana'] }),
  show('mesmo-tema', { themes: ['time travel'] }),
  show('odiada', {
    cast: ['Bia'],
    genres: ['Crime'],
    country: 'JP',
    year: 1999,
  }),
  show('parecida-com-odiada', {
    cast: ['Bia'],
    genres: ['Crime'],
    country: 'JP',
    year: 1999,
  }),
  show('outra-plataforma', { cast: ['Ana'], platforms: ['viki'] }),
  ...Array.from({ length: 20 }, (_, i) =>
    show(`resto-${i}`, { country: 'CN', year: 2005 }),
  ),
];
const ids = (r) => r.map((x) => x.show.id);
const watched = {
  amada: { score: 10, show: shows[0] },
  odiada: { score: 2, show: shows[3] },
};

test('sugere o parecido com o que teve nota alta, com o motivo', () => {
  const found = recommend(shows, watched);
  assert.deepEqual(ids(found).slice(0, 3).sort(), [
    'mesmo-elenco',
    'mesmo-tema',
    'outra-plataforma',
  ]);
  const cast = found.find((x) => x.show.id === 'mesmo-elenco');
  assert.equal(cast.reasons[0], 'Com Ana, de “amada” (sua nota 10)');
  const theme = found.find((x) => x.show.id === 'mesmo-tema');
  assert.equal(
    theme.reasons[0],
    'Tema viagem no tempo, como “amada” (sua nota 10)',
  );
});

test('não sugere assistidas nem o parecido com nota baixa', () => {
  const found = ids(recommend(shows, watched));
  for (const id of ['amada', 'odiada', 'parecida-com-odiada'])
    assert.ok(!found.includes(id), id);
});

test('respeita os streamings marcados', () => {
  assert.ok(
    !ids(recommend(shows, watched, {}, ['netflix'])).includes(
      'outra-plataforma',
    ),
  );
});

test('"Quero ver" conta como gosto, mas não a favor da própria série', () => {
  const found = recommend(shows, {}, { amada: { show: shows[0] } });
  assert.ok(ids(found).includes('mesmo-elenco'));
  const own = found.find((x) => x.show.id === 'amada');
  assert.equal(own, undefined);
});

test('sem nota nem lista não há sugestão', () => {
  assert.deepEqual(recommend(shows), []);
  assert.equal(hasTaste(), false);
  assert.equal(hasTaste({ a: { score: 3, show: {} } }), false);
  assert.equal(hasTaste({ a: { score: null, show: {} } }), true);
});

test('funciona sem elenco e temas no catálogo, e com dados estranhos do backup', () => {
  const plain = [
    show('a'),
    show('b'),
    ...Array.from({ length: 5 }, (_, i) =>
      show(`c${i}`, { genres: ['Crime'], country: 'CN', year: 1990 }),
    ),
  ];
  assert.equal(
    recommend(plain, { a: { score: 9, show: plain[0] } })[0].show.id,
    'b',
  );
  assert.doesNotThrow(() =>
    recommend(plain, {
      x: { score: 9, show: { title: 'x', cast: 'Ana', themes: [1] } },
    }),
  );
});

test('põe os nomes de people.json nas séries', () => {
  const [a, b] = addCredits([{ id: 'a' }, { id: 'b' }], {
    people: { 1: { name: 'Ana' }, 2: { name: 'Rui' } },
    shows: { a: { cast: [1, 9], writers: [2], directors: [] } },
  });
  assert.deepEqual(
    [a.cast, a.writers, a.directors, b.cast],
    [['Ana'], ['Rui'], [], undefined],
  );
  assert.doesNotThrow(() => addCredits([a], null));
});

test('série no diário conta como gosto e não é sugerida de novo', () => {
  const diary = { amada: { show: shows[0], episodes: {} } };
  const found = recommend(shows, {}, {}, [], diary);
  assert.ok(ids(found).includes('mesmo-elenco'));
  assert.ok(!ids(found).includes('amada'));
  assert.equal(
    found.find((x) => x.show.id === 'mesmo-elenco').reasons[0],
    'Com Ana, de “amada” (no seu diário)',
  );
  assert.equal(hasTaste({}, {}, diary), true);
});

test('entradas estragadas no aparelho são ignoradas', () => {
  const found = recommend(
    shows,
    { amada: watched.amada, x: null },
    { y: null },
    [],
    { z: null },
  );
  assert.ok(ids(found).includes('mesmo-elenco'));
});

test('"Não me interessa" só esconde, sem mudar as outras', () => {
  const before = recommend(shows, watched);
  const after = recommend(
    shows,
    watched,
    {},
    [],
    {},
    { 'mesmo-elenco': { title: 'mesmo-elenco' } },
  );
  assert.deepEqual(
    after,
    before.filter((x) => x.show.id !== 'mesmo-elenco'),
  );
});

test('liga ao catálogo só as pessoas do que está salvo', () => {
  const list = [
    show('salvo', { type: 'movie' }),
    show('outro', { type: 'movie', cast: ['antigo'] }),
    show('sem-ficha', { type: 'movie' }),
  ];
  const cast = {
    salvo: { cast: [1], directors: [2], writers: [] },
    outro: { cast: [3, 1], directors: [4], writers: [2] },
  };
  const people = { 1: { name: 'Ana' }, 2: { name: 'Rui' } };
  addLikedCredits(list, cast, people, ['salvo']);
  assert.deepEqual(
    [list[1].cast, list[1].writers, list[1].directors, list[2].cast],
    [['Ana'], ['Rui'], [], undefined],
  );
  assert.doesNotThrow(() => addLikedCredits(list, {}, undefined, ['x']));
});
