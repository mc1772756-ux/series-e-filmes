import test from 'node:test';
import assert from 'node:assert/strict';
import { countryName, loadCredits, loadEpisodes, loadSynopses } from '../public/details.js';

test('nome de qualquer país', () => {
  assert.equal(countryName('KR'), 'Coreia do Sul');
  assert.equal(countryName('US'), 'Estados Unidos');
  assert.equal(countryName(null), undefined);
  assert.equal(countryName('constructor'), undefined);
});

test('junta os dois arquivos de episódios, mesmo faltando um', async () => {
  const files = { 'data/episodes.json': { shows: { a: 1 } } };
  assert.deepEqual(await loadEpisodes(async (f) => files[f] ?? null), { a: 1 });
});

test('elenco: só baixa o que falta e não altera a base', async () => {
  const base = { people: { 1: { name: 'Ana' } }, shows: { 'tmdb-1': { cast: [1] } } };
  const asked = [];
  const get = async (path) => {
    asked.push(path);
    return { people: { 2: { name: 'Bia' } }, shows: { 'tmdb-m129': { cast: [2] }, 'tmdb-m257': { cast: [2] } } };
  };
  const result = await loadCredits([{ id: 'tmdb-1', tmdbId: 1 }, { id: 'tmdb-m129', tmdbId: 129 }, { id: 'manual-1' }], base, get);
  assert.deepEqual(asked, ['data/detalhes/1.json']);
  assert.deepEqual(Object.keys(result.shows), ['tmdb-1', 'tmdb-m129']);
  assert.equal(result.people[2].name, 'Bia');
  assert.equal(Object.keys(base.shows).length, 1);
});

test('sinopses dos demais títulos se juntam às dos doramas', async () => {
  const get = async () => ({ shows: { 'tmdb-m2': { o: 'um assalto', cast: [1] } } });
  const result = await loadSynopses([{ id: 'tmdb-1', tmdbId: 1 }, { id: 'tmdb-m2', tmdbId: 2 }], { 'tmdb-1': { o: 'médica' } }, get);
  assert.deepEqual(result, { 'tmdb-1': { o: 'médica' }, 'tmdb-m2': { o: 'um assalto' } });
});
