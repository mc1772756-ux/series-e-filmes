import test from 'node:test';
import assert from 'node:assert/strict';
import { reforcar } from '../public/acessibilidade.js';
import { COLORS, parsePrefs } from '../public/lib.js';

const lum = (cor) =>
  [1, 3, 5]
    .map((i) => parseInt(cor.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((soma, v, i) => soma + v * [0.2126, 0.7152, 0.0722][i], 0);
const contraste = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

test('no alto contraste toda cor base passa de 7 para 1', () => {
  for (const [nome, [escuro, claro]] of Object.entries(COLORS)) {
    assert.ok(contraste(reforcar(escuro, false), '#000000') >= 7, nome);
    assert.ok(contraste(reforcar(claro, true), '#ffffff') >= 7, nome);
  }
});

test('opções de acessibilidade vêm desligadas e são mantidas', () => {
  const padrao = parsePrefs({ textSize: 'gigante', contrast: 'sim' });
  assert.equal(padrao.textSize, 'normal');
  assert.equal(padrao.contrast, false);
  const salvo = {
    textSize: 'maior',
    contrast: true,
    calm: true,
    buttons: true,
  };
  const lido = parsePrefs(salvo);
  for (const [chave, valor] of Object.entries(salvo))
    assert.equal(lido[chave], valor, chave);
});
