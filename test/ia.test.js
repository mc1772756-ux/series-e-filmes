import test from 'node:test';
import assert from 'node:assert/strict';
import { retry, AIError, WAITS } from '../public/ia.js';

const refused = () =>
  new Error('Error (429) occurred while trying to load file');
function flaky(failures, error = refused) {
  let calls = 0;
  const task = async () => {
    if (++calls <= failures) throw error();
    return 'ok';
  };
  return { task, calls: () => calls };
}
const run = (task, waited = [], retries = []) =>
  retry(
    task,
    () => retries.push(1),
    WAITS,
    async (ms) => {
      waited.push(ms);
    },
  );

test('download recusado é tentado de novo com espera crescente', async () => {
  const waited = [];
  const retries = [];
  const t = flaky(2);
  assert.equal(await run(t.task, waited, retries), 'ok');
  assert.deepEqual(waited, WAITS.slice(0, 2));
  assert.equal(retries.length, 2);
});

test('desiste depois das esperas', async () => {
  const waited = [];
  const t = flaky(99);
  await assert.rejects(run(t.task, waited), /429/);
  assert.equal(t.calls(), WAITS.length + 1);
  assert.deepEqual(waited, WAITS);
});

test('erro do próprio app não é repetido', async () => {
  const t = flaky(99, () => new AIError('desatualizado'));
  await assert.rejects(run(t.task), /desatualizado/);
  assert.equal(t.calls(), 1);
});
