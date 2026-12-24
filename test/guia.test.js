import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { guideGroups, sourceHost } from '../public/lib/guia.js';

const guide = JSON.parse(
  readFileSync(new URL('../public/data/guia.json', import.meta.url), 'utf8'),
);

test('o guia publicado aparece inteiro, por categoria', () => {
  const groups = guideGroups(guide);
  assert.equal(groups.length, guide.categorias.length);
  assert.equal(
    groups.reduce((sum, g) => sum + g.items.length, 0),
    guide.itens.length,
  );
  for (const item of guide.itens) {
    assert.ok(item.fontes.every(sourceHost), item.id);
    assert.equal(Boolean(item.coreano), Boolean(item.leitura), item.id);
  }
});

test('arquivo estragado não quebra o guia', () => {
  assert.deepEqual(guideGroups(null), []);
  assert.deepEqual(guideGroups({ categorias: 'x', itens: {} }), []);
  assert.equal(sourceHost('javascript:alert(1)'), null);
  assert.equal(sourceHost('nada'), null);
});
