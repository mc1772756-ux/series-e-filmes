import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { draw, fits, forKids, pick, spinSteps } from '../public/escolha-lib.js';

const show = (id, extra = {}) => ({
  id,
  title: id,
  type: 'tv',
  runtime: 45,
  episodes: 16,
  genres: ['Drama'],
  popularity: 10,
  ...extra,
});
const zero = () => 0;

test('o tempo livre decide o que cabe', () => {
  const movie = show('m', { type: 'movie', runtime: 130 });
  assert.equal(fits(movie, 'curto'), null);
  assert.equal(fits(movie, 'hora'), null);
  assert.match(fits(movie, 'noite'), /130 min/);
  assert.equal(fits(movie, 'fim'), null);
  assert.match(fits(show('s'), 'hora'), /45 min/);
  assert.match(fits(show('s', { runtime: 27 }), 'hora'), /2 episódios/);
  assert.equal(fits(show('s'), 'curto'), null);
  assert.match(fits(show('s'), 'fim'), /12 horas/);
  assert.equal(fits(show('s', { episodes: 100 }), 'fim'), null);
  assert.equal(fits(show('s', { runtime: undefined }), 'hora'), null);
});

test('com crianças só o que é para crianças, sem medo nem crime', () => {
  assert.ok(forKids(show('a'), ['criancas']));
  assert.ok(forKids(show('a', { genres: ['Kids'] }), []));
  assert.ok(!forKids(show('a'), []));
  assert.ok(!forKids(show('a'), ['criancas', 'medo']));
  assert.ok(!forKids(show('a', { genres: ['Família', 'Terror'] }), []));
});

test('dá 3 opções do humor pedido, cada uma com uma frase', () => {
  const shows = ['a', 'b', 'c', 'd', 'e'].map((id) => show(id));
  const tags = { a: ['rir'], b: ['rir'], c: ['rir'], d: ['rir'], e: ['medo'] };
  const found = pick({
    shows,
    mood: 'rir',
    tagsOf: (s) => tags[s.id],
    labelsOf: () => ['Para rir'],
    wishlist: { d: {} },
    random: zero,
  });
  assert.equal(found.length, 3);
  assert.equal(found[0].show.id, 'd');
  assert.ok(!found.some((f) => f.show.id === 'e'));
  assert.equal(
    found[0].reason,
    'É marcado como “para rir”, cada episódio tem 45 min e está no seu “Quero ver”.',
  );
});

test('o que foi pulado não volta, e sem etiqueta vale o gênero', () => {
  const shows = [show('a', { genres: ['Comédia'] }), show('b')];
  const found = pick({ shows, mood: 'rir', random: zero });
  assert.deepEqual(
    found.map((f) => f.show.id),
    ['a'],
  );
  assert.deepEqual(pick({ shows, skip: () => true }), []);
});

test('a roleta não repete o anterior e termina no sorteado', () => {
  const list = [show('a'), show('b')];
  assert.equal(draw(list, 'a', zero).id, 'b');
  assert.equal(draw([list[0]], 'a', zero).id, 'a');
  assert.equal(draw([], null), null);
  const steps = spinSteps(list, list[1]);
  assert.equal(steps.at(-1).show.id, 'b');
  assert.ok(steps.at(-1).wait > steps[0].wait);
});

test('com o catálogo real há 3 opções para cada humor e tempo comum', () => {
  const read = (file) =>
    JSON.parse(
      readFileSync(new URL(`../public/data/${file}`, import.meta.url)),
    );
  const shows = read('catalog.json').shows;
  const tags = read('etiquetas/catalog.json');
  const names = new Map(read('etiquetas/nomes.json').map((r) => [r[0], r[1]]));
  const tagsOf = (s) =>
    [...(tags[s.tmdbId] ?? '')].map((letter) => names.get(letter));
  for (const mood of ['rir', 'romance', 'chorar', 'tensao', 'pensar'])
    for (const time of ['hora', 'noite', 'fim'])
      assert.equal(
        pick({ shows, tagsOf, mood, time }).length,
        3,
        `${mood} ${time}`,
      );
});
