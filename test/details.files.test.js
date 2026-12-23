import test from 'node:test';
import assert from 'node:assert/strict';
import { countryName, loadEpisodes } from '../public/details.js';

test('nome de qualquer país', () => {
  assert.equal(countryName('KR'), 'Coreia do Sul');
  assert.equal(countryName('US'), 'Estados Unidos');
  assert.equal(countryName(null), undefined);
  assert.equal(countryName('constructor'), undefined);
});

test('junta os dois arquivos de episódios, mesmo faltando um', async () => {
  const files = { 'episodes.json': { shows: { a: 1 } } };
  assert.deepEqual(await loadEpisodes(async (f) => files[f] ?? null), { a: 1 });
});
