import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DISTRICTS,
  SPECIAL,
  buildCity,
  districtOf,
  nextStep,
} from '../public/cidade-lib.js';
import {
  CENTERS,
  LOTS_PER_DISTRICT,
  MAX_FLOORS,
  RIVER,
  ROADS,
  distance,
  districtLots,
  plan,
} from '../public/cidade-mapa.js';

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
  const d = (n, watching = []) => ({ seen: Array(n).fill(0), watching });
  assert.match(nextStep(d(0)), /Marque um título/);
  assert.match(nextStep(d(0, [1])), /Termine/);
  assert.equal(nextStep(d(24)), 'Falta 1 para o prédio especial.');
  assert.equal(nextStep(d(7)), 'Faltam 18 para o prédio especial.');
  assert.equal(nextStep(d(SPECIAL)), 'O prédio especial já está de pé.');
});

const cityOf = (n, extra = {}) =>
  buildCity(
    [],
    Object.fromEntries(
      Array.from({ length: n }, (_, i) => [
        i,
        { show: show(String(i), ['Comédia']) },
      ]),
    ),
    extra,
  );
const size = (map) => map.houses.reduce((sum, h) => sum + 1 + h.floors, 0);

test('cada título visto faz a cidade crescer um pouco', () => {
  const cap = (LOTS_PER_DISTRICT - 2) * MAX_FLOORS;
  for (let n = 0; n <= cap; n++)
    assert.equal(size(plan(cityOf(n), SPECIAL)), n, `com ${n} títulos`);
  const huge = plan(cityOf(cap + 7), SPECIAL);
  assert.equal(size(huge), cap);
  assert.equal(huge.gardens[0].flowers, 7);
});

test('o que já foi construído não muda de lugar', () => {
  const places = (n) =>
    plan(cityOf(n), SPECIAL).houses.map((h) => `${h.u},${h.v}`);
  const big = places(60);
  assert.deepEqual(big.slice(0, 5), places(5));
});

test('o prédio especial aparece aos 25 títulos do bairro', () => {
  assert.equal(plan(cityOf(SPECIAL - 1), SPECIAL).specials.length, 0);
  assert.equal(plan(cityOf(SPECIAL), SPECIAL).specials.length, 1);
});

test('série em andamento vira obra e abre o bairro', () => {
  const map = plan(
    cityOf(0, {
      a: { episodes: { '1x1': {} }, show: show('a', ['Crime']) },
    }),
    SPECIAL,
  );
  assert.equal(map.sites.length, 1);
  assert.ok(map.open.has('misterio'));
});

test('todo bairro tem terreno em volta do próprio centro', () => {
  for (const { id } of DISTRICTS) {
    const lots = districtLots()[id];
    assert.equal(lots.length, LOTS_PER_DISTRICT, id);
    for (const { u, v } of lots) {
      const far = (other) =>
        Math.hypot(u - CENTERS[other][0], v - CENTERS[other][1]);
      assert.ok(far(id) < 3.401, id);
      assert.ok(
        Object.keys(CENTERS).every((o) => far(o) >= far(id)),
        id,
      );
    }
  }
});

test('as ruas cruzam o rio, não andam dentro dele', () => {
  for (const { ids, points } of ROADS) {
    let run = 0;
    for (const [u, v] of points) {
      run = distance(u, v, RIVER) < 0.55 ? run + 1 : 0;
      assert.ok(run <= 6, ids.join(' '));
    }
  }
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
