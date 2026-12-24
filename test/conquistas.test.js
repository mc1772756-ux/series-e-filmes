import test from 'node:test';
import assert from 'node:assert/strict';
import { bestWeekend, fresh, medals } from '../public/conquistas-lib.js';

const at = (day, hour) => new Date(2026, 11, day, hour).toISOString();
const show = (country) => ({ title: 'x', country, type: 'tv' });
const earned = (data) =>
  medals(data)
    .filter((m) => m.earned)
    .map((m) => m.id);

test('fim de semana junta sábado e domingo, sem datas inventadas', () => {
  // 19 e 20/12/2026 são sábado e domingo; 21 é segunda.
  const episodes = {
    '1x1': { at: at(19, 10) },
    '1x2': { at: at(19, 11) },
    '1x3': { at: at(20, 12) },
    '1x4': { at: at(21, 12) },
    '1x5': { at: null },
    '1x6': { at: 5 },
  };
  assert.equal(bestWeekend({ a: { episodes } }), 3);
  assert.equal(bestWeekend({}), 0);
});

test('"parei neste" grava o mesmo instante e conta uma vez', () => {
  const stamp = { at: at(19, 10) };
  const episodes = { '1x1': stamp, '1x2': stamp, '1x3': stamp };
  assert.equal(bestWeekend({ a: { episodes } }), 1);
});

test('países e títulos contam o que foi registrado, com ou sem data', () => {
  const watched = Object.fromEntries(
    ['KR', 'JP', 'BR'].map((c, i) => [`t${i}`, { score: 10, show: show(c) }]),
  );
  assert.deepEqual(earned({ watched }), ['titulos-1', 'paises-3', 'dez-1']);
  assert.deepEqual(earned({}), []);
});

test('na primeira vez avisa tudo junto; depois só o que é novo', () => {
  const list = medals({ watched: { a: { show: show('KR') } } });
  const one = fresh(list, null);
  assert.equal(one.first, true);
  assert.deepEqual(one.seen, ['titulos-1']);
  assert.deepEqual(fresh(list, one.seen).news, []);
  // Tirar um título e marcar de novo não repete o aviso.
  assert.deepEqual(fresh(medals({}), one.seen).seen, ['titulos-1']);
});
