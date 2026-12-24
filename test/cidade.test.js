import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DISTRICTS,
  HOUSES,
  buildCity,
  districtOf,
  houses,
  nextStep,
} from '../public/cidade-lib.js';

const show = (id, genres = [], themes = []) => ({
  id,
  title: id,
  genres,
  themes,
});
const get = (city, id) => city.districts.find((d) => d.id === id);

test('cada título vai para o bairro mais específico', () => {
  assert.equal(
    districtOf(show('a', ['Drama'], ['romance', 'doctor'])),
    'hospital',
  );
  assert.equal(districtOf(show('b', ['Comédia'], ['romance'])), 'comedia');
  assert.equal(districtOf(show('c', ['Drama'], ['romance'])), 'romance');
  assert.equal(districtOf(show('d', ['Terror'])), 'terror');
  assert.equal(
    districtOf(show('e', ['Sci-Fi & Fantasy'], ['alien'])),
    'ficcao',
  );
  assert.equal(districtOf(show('f', ['Sci-Fi & Fantasy'])), 'fantasia');
  assert.equal(districtOf(show('g', ['Ficção científica'])), 'ficcao');
  assert.equal(districtOf(show('h', ['Crime'])), 'misterio');
  assert.equal(districtOf(show('i', ['Action & Adventure'])), 'acao');
});

test('sem gênero conhecido, ou sem dados, vai para o Centro', () => {
  assert.equal(districtOf(show('a', ['Drama'])), 'centro');
  assert.equal(districtOf({ title: 'antigo' }), 'centro');
  assert.equal(
    districtOf(show('b', ['Drama'], ['glove', 'beloved'])),
    'centro',
  );
});

test('uma casa a cada cinco títulos, com limite', () => {
  assert.deepEqual([0, 4, 5, 9, 10, 500].map(houses), [0, 0, 1, 1, 2, HOUSES]);
});

test('a cidade sai das assistidas e do diário, sem contar nada duas vezes', () => {
  const shows = [
    show('1', ['Comédia']),
    show('2', ['Comédia']),
    show('3', ['Crime']),
  ];
  const watched = {
    1: { score: 9.5, show: shows[0] },
    2: { score: 8, show: shows[1] },
  };
  const diary = {
    1: { episodes: { '1x1': {} }, show: shows[0] },
    3: { episodes: { '1x1': {} }, show: shows[2] },
    4: { episodes: {} },
  };
  const city = buildCity(shows, watched, diary);
  assert.equal(city.total, 2);
  assert.equal(get(city, 'comedia').seen.length, 2);
  assert.equal(get(city, 'comedia').lanterns, 1);
  assert.equal(get(city, 'comedia').watching.length, 0);
  assert.equal(get(city, 'misterio').watching.length, 1);
});

test('título que saiu do catálogo continua na cidade', () => {
  const city = buildCity([], {
    x: { score: null, show: show('x', ['Crime']) },
    y: {},
  });
  assert.equal(city.total, 1);
  assert.equal(get(city, 'misterio').seen[0].title, 'x');
});

test('texto do próximo passo', () => {
  const d = (n, watching = []) => ({
    seen: Array(n).fill(0),
    watching,
    houses: houses(n),
  });
  assert.match(nextStep(d(0)), /Marque um título/);
  assert.match(nextStep(d(0, [1])), /Termine/);
  assert.equal(nextStep(d(4)), 'Falta 1 para a próxima casa.');
  assert.equal(nextStep(d(7)), 'Faltam 3 para a próxima casa.');
  assert.equal(nextStep(d(20)), 'Bairro completo.');
});

test('o catálogo atual se espalha por vários bairros e o app guarda os arquivos para uso offline', () => {
  const data = JSON.parse(
    readFileSync(new URL('../public/data/catalog.json', import.meta.url)),
  );
  const used = new Set(data.shows.map(districtOf));
  assert.ok(used.size >= 8);
  assert.ok([...used].every((id) => DISTRICTS.some((d) => d.id === id)));
  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  for (const file of ['cidade.js', 'cidade-lib.js'])
    assert.ok(sw.includes(`'${file}'`));
});
