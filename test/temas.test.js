import test from 'node:test';
import assert from 'node:assert/strict';
import {
  categoriesOf,
  filterShows,
  parsePrefs,
  genreLabel,
  genreKey,
} from '../public/lib.js';
import {
  temaDe,
  temaDoGenero,
  estacaoDe,
  noite,
  TEMAS,
  porGenero,
  porEstacao,
} from '../public/temas.js';

const show = (genres, themes) => ({ genres, themes });

test('um título entra em várias categorias, pelos gêneros e temas', () => {
  const found = categoriesOf(
    show(['Drama'], ['zombie', 'high school', 'romance']),
  );
  assert.deepEqual([...found].sort(), [
    'Drama',
    'Escolar',
    'Romance',
    'Terror',
  ]);
});

test('bromance, fantasma sozinho e "ghosting" não viram romance nem terror', () => {
  assert.ok(!categoriesOf(show([], ['bromance'])).has('Romance'));
  assert.deepEqual([...categoriesOf(show([], ['ghost']))], ['Fantasia']);
  assert.ok(!categoriesOf(show([], ['ghosting'])).has('Terror'));
});

test('o filtro de gênero acha a categoria tirada dos temas', () => {
  const list = [show(['Drama'], ['revenge']), show(['Drama'], [])];
  assert.equal(filterShows(list, { genre: 'Vingança' }).length, 1);
  assert.equal(filterShows(list, { genre: 'Drama' }).length, 2);
});

test('o tema mais marcante vence; Drama sozinho não tem tema', () => {
  assert.equal(temaDe(show(['Comédia'], ['romance', 'horror'])), 'terror');
  assert.equal(temaDe(show(['Comédia'], ['romance'])), 'comedia');
  assert.equal(temaDe(show(['Drama'], [])), null);
  assert.equal(temaDoGenero('Romance'), 'romance');
  assert.equal(temaDoGenero('Drama'), null);
  assert.equal(TEMAS.length, 8);
});

test('estação do hemisfério sul e noite', () => {
  assert.equal(estacaoDe(new Date(2026, 11, 23)), 'verao');
  assert.equal(estacaoDe(new Date(2026, 3, 1)), 'outono');
  assert.equal(estacaoDe(new Date(2026, 6, 1)), 'inverno');
  assert.equal(estacaoDe(new Date(2026, 9, 1)), 'primavera');
  // 20h, 12h, 5h59 e 6h em Brasília (UTC-3).
  assert.ok(noite(new Date('2026-01-01T23:00:00Z')));
  assert.ok(!noite(new Date('2026-01-01T15:00:00Z')));
  assert.ok(noite(new Date('2026-01-01T08:59:00Z')));
  assert.ok(!noite(new Date('2026-01-01T09:00:00Z')));
});

test('ajuste do fundo e nome em português do gênero histórico', () => {
  assert.equal(parsePrefs({}).effects, 'auto');
  assert.equal(parsePrefs({ effects: 'leve' }).effects, 'leve');
  assert.equal(genreLabel('História'), 'Histórico');
  assert.equal(genreKey('Histórico'), 'História');
});

test('a aparência vem em Normal e só as opções novas mudam o fundo', () => {
  assert.equal(parsePrefs({}).look, 'normal');
  assert.equal(parsePrefs({ look: 'x' }).look, 'normal');
  assert.equal(parsePrefs({ look: 'ambos' }).look, 'ambos');
  assert.deepEqual(
    ['normal', 'genero', 'estacoes', 'ambos'].map((a) => [
      porGenero(a),
      porEstacao(a),
    ]),
    [
      [false, false],
      [true, false],
      [false, true],
      [true, true],
    ],
  );
});
