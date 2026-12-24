import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../public/', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');

// Todo .js e .css do app, em qualquer pasta, menos o próprio service worker.
const code = readdirSync(root, { recursive: true })
  .map((file) => file.replaceAll('\\', '/'))
  .filter((file) => /\.(js|css)$/.test(file) && file !== 'sw.js')
  .filter((file) => !file.startsWith('data/'));

test('todo arquivo do app entra na cópia offline', () => {
  const sw = read('sw.js');
  const missing = code.filter((file) => !sw.includes(`'${file}'`));
  assert.deepEqual(missing, []);
});

test('a cópia offline não pede arquivo que não existe', () => {
  const list = read('sw.js').match(/const FILES = \[([\s\S]*?)\];/)[1];
  const files = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const missing = files.filter(
    (f) => f !== './' && !existsSync(new URL(f, root)),
  );
  assert.deepEqual(missing, []);
});

test('toda importação aponta para um arquivo que existe', () => {
  const broken = [];
  for (const file of code.filter((f) => f.endsWith('.js'))) {
    const base = new URL(file, root);
    for (const [, path] of read(file).matchAll(/from '(\.[^']+)'/g)) {
      if (!existsSync(new URL(path, base))) broken.push(`${file}: ${path}`);
    }
  }
  assert.deepEqual(broken, []);
});
