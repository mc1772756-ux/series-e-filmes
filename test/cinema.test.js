import test from 'node:test';
import assert from 'node:assert/strict';
import {
  swipeDirection,
  nearEdge,
  mainColor,
  shades,
  tiltFrom,
} from '../public/cinema-lib.js';

test('direção do arrasto', () => {
  assert.equal(swipeDirection(120, 10), 'right');
  assert.equal(swipeDirection(-120, -30), 'left');
  assert.equal(swipeDirection(20, -140), 'up');
  assert.equal(swipeDirection(0, 140), null, 'para baixo não faz nada');
  assert.equal(swipeDirection(40, -40), null, 'arrasto curto volta');
  assert.equal(swipeDirection(90, -200), 'up', 'vale o eixo maior');
});

test('toque na borda fica para o voltar do celular', () => {
  assert.ok(nearEdge(5, 390));
  assert.ok(nearEdge(385, 390));
  assert.ok(!nearEdge(200, 390));
});

const pixels = (...list) =>
  Uint8ClampedArray.from(
    list.flatMap(([rgb, n]) =>
      Array(n)
        .fill([...rgb, 255])
        .flat(),
    ),
  );

test('cor principal ignora preto, branco e cinza', () => {
  const found = mainColor(
    pixels([[0, 0, 0], 50], [[255, 255, 255], 30], [[200, 20, 30], 20]),
  );
  assert.ok(found.hue >= 350 || found.hue <= 10, String(found.hue));
  assert.equal(mainColor(pixels([[90, 90, 90], 100])), null);
  assert.equal(mainColor(new Uint8ClampedArray()), null);
});

test('vermelhos dos dois lados do zero contam juntos', () => {
  const found = mainColor(
    pixels([[220, 30, 60], 30], [[220, 60, 30], 30], [[30, 60, 220], 40]),
  );
  assert.ok(found.hue >= 340 || found.hue <= 20, String(found.hue));
});

test('tom claro no escuro e escuro no claro', () => {
  const color = { hue: 200, saturation: 1 };
  assert.equal(shades(color).accent, 'hsl(200 90% 76%)');
  assert.equal(shades(color, true).accent, 'hsl(200 90% 27%)');
});

test('inclinação é relativa ao descanso e tem limite', () => {
  const rest = { beta: 40, gamma: 0 };
  assert.deepEqual(tiltFrom(rest, { beta: 40, gamma: 0 }), { x: 0, y: 0 });
  assert.deepEqual(tiltFrom(rest, { beta: 47.5, gamma: -60 }), {
    x: -1,
    y: 0.5,
  });
});

test('pôster escuro ainda dá a cor', () => {
  const found = mainColor(pixels([[20, 55, 30], 100]));
  assert.ok(found.hue > 110 && found.hue < 160, String(found?.hue));
});
