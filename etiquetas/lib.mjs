import { readFile, readdir } from 'node:fs/promises';

const here = new URL('./', import.meta.url);
export const vocab = JSON.parse(
  await readFile(new URL('vocabulario.json', here), 'utf8'),
);
export const tipos = new Map(
  Object.entries(vocab).flatMap(([tipo, tags]) =>
    Object.keys(tags).map((t) => [t, tipo]),
  ),
);

// "código: a b c" por linha. Devolve Map código -> [etiquetas].
export function lerLinhas(text) {
  const found = new Map();
  for (const line of text.split('\n')) {
    const m = line.match(/^(m?\d+):\s*(.*)$/);
    if (m) found.set(m[1], m[2] === '-' ? [] : m[2].split(/\s+/));
  }
  return found;
}

// Os lotes em ordem: o arquivo de nome maior corrige os anteriores.
export async function lerResultados(dir = new URL('lotes/', here)) {
  const all = new Map();
  for (const name of (await readdir(dir))
    .filter((n) => n.endsWith('.txt'))
    .sort())
    for (const [id, tags] of lerLinhas(
      await readFile(new URL(name, dir), 'utf8'),
    ))
      all.set(id, tags);
  return all;
}
