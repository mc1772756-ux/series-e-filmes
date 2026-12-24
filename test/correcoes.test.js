import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mark,
  readTranslations,
  tidyTitles,
  translate,
} from '../scripts/correcoes-lib.mjs';

test('troca só o texto que foi traduzido', () => {
  const table = {
    a: { src: mark('Old text'), pt: 'Texto antigo' },
    b: { src: mark('Old text'), pt: 'x' },
    c: { src: mark('No Plot'), pt: '' },
  };
  const out = translate(
    { a: 'Old text', b: 'Sinopse nova do TMDB', c: 'No Plot', d: 'fica' },
    table,
  );
  assert.deepEqual(out, {
    a: 'Texto antigo',
    b: 'Sinopse nova do TMDB',
    c: '',
    d: 'fica',
  });
  assert.deepEqual(translate(out, table), out);
});

test('tira espaços sobrando dos títulos', () => {
  assert.equal(tidyTitles([{ title: ' A  B ' }])[0].title, 'A B');
});

test('as traduções gravadas têm o formato certo', async () => {
  const entries = Object.entries(await readTranslations());
  assert.ok(entries.length > 2000);
  for (const [id, { src, pt }] of entries) {
    assert.match(id, /^tmdb-m?\d+$/);
    assert.match(src, /^[0-9a-f]{12}$/);
    assert.equal(typeof pt, 'string');
  }
});

test('espaço a mais no texto original ainda é traduzido', () => {
  const table = { a: { src: mark('Old text'), pt: 'Texto antigo' } };
  assert.equal(translate({ a: 'Old  text\n' }, table).a, 'Texto antigo');
});
