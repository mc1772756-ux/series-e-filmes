import test from 'node:test';
import assert from 'node:assert/strict';
import { retrospective, retroCards, retroYears, UNDATED_YEAR } from '../public/retro.js';

const show = (id, extra = {}) => ({ id, title: id, country: 'KR', genres: ['Drama'], episodes: 10, runtime: 60, ...extra });
const run = (data) => retrospective({ watched: {}, year: 2026, ...data });

test('série sem data conta em 2026; com data, no ano dela', () => {
  const watched = { a: { score: null, show: show('a') }, b: { at: '2027-03-10T12:00:00Z', show: show('b') } };
  assert.equal(UNDATED_YEAR, 2026);
  assert.equal(run({ watched }).count, 1);
  assert.equal(run({ watched, year: 2027 }).count, 1);
  assert.deepEqual(retroYears(watched), [2027, 2026]);
});

test('horas usam o catálogo e têm um padrão quando falta a duração', () => {
  assert.equal(run({ watched: { a: { show: show('a') } } }).hours, 10);
  assert.equal(run({ watched: { a: { show: { id: 'a', title: 'a' } } } }).hours, 16);
  assert.equal(run({ watched: { a: { show: show('a', { episodes: undefined, seasons: [8, 4] }) } } }).hours, 12);
  // Os dados do catálogo valem mais que a cópia antiga guardada no aparelho.
  assert.equal(run({ watched: { a: { show: show('a') } }, shows: [show('a', { episodes: 20 })] }).hours, 20);
});

test('o diário conta episódios do ano e não repete a série já marcada', () => {
  const diary = { a: { show: show('a'), episodes: {
    '1x1': { at: '2025-06-01T12:00:00Z', min: 60 },
    '1x2': { at: '2026-06-01T12:00:00Z', min: 90 },
    '1x3': { at: '2026-06-02T12:00:00Z', min: null },
    '1x4': { at: null, min: 60 },
  } } };
  // Só o diário: os dois episódios datados de 2026 (90 + 60 minutos).
  assert.equal(run({ diary }).hours, 3);
  assert.equal(run({ diary }).count, 1);
  // Marcada como assistida: a série inteira, menos o episódio de 2025 e o visto antes.
  assert.equal(run({ diary, watched: { a: { show: show('a') } } }).hours, 8);
  assert.equal(run({ diary, year: 2024 }).count, 0);
});

test('rankings, atores principais e favoritas', () => {
  const watched = {
    a: { score: 7, show: show('a') },
    b: { score: 9.5, show: show('b', { country: 'JP', genres: ['Drama', 'Comédia'] }) },
    c: { score: null, show: show('c') },
  };
  const people = {
    people: { 1: { name: 'Ana' }, 2: { name: 'Bia' }, 9: { name: 'Figurante' } },
    shows: { a: { cast: [1, 2] }, b: { cast: [1] }, c: { cast: [3, 4, 5, 6, 7, 9] } },
  };
  const r = run({ watched, people });
  assert.deepEqual(r.genres[0], { name: 'Drama', count: 3 });
  assert.deepEqual(r.countries.map((c) => c.name), ['Coreia do Sul', 'Japão']);
  assert.deepEqual(r.actors, [{ name: 'Ana', count: 2 }, { name: 'Bia', count: 1 }]);
  assert.deepEqual(r.favorites, [{ name: 'b', score: 9.5 }, { name: 'a', score: 7 }]);
  assert.equal(retroCards(r).at(-1).rows[0].detail, 'nota 9,5');
});

test('cartão sem dados não aparece', () => {
  assert.deepEqual(retroCards(run({})), []);
  const cards = retroCards(run({ watched: { a: { score: null, show: show('a') } } }));
  assert.deepEqual(cards.map((c) => c.slug), ['horas', 'generos', 'paises']);
});

test('dados estragados do aparelho não quebram a retrospectiva', () => {
  const watched = { a: null, b: { at: 5, show: show('b', { country: 'constructor' }) } };
  assert.deepEqual(retroYears(watched), [2026]);
  const r = run({ watched, people: { people: {}, shows: { b: { cast: 7 } } } });
  assert.equal(r.count, 1);
  assert.deepEqual(r.countries, []);
});
