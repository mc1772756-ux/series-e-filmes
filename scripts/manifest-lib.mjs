// Lista dos arquivos de dados com a marca de cada um: o celular baixa só os que mudaram.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// notas.json é a memória do robô; o app não lê.
const SKIP = new Set(['manifest.json', 'notas.json']);

export async function writeManifest(dir) {
  const names = (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((e) => e.isFile())
    .map((e) =>
      relative(fileURLToPath(dir), join(e.parentPath, e.name))
        .split(sep)
        .join('/'),
    )
    .filter((n) => !SKIP.has(n) && /\.(json|bin)$/.test(n))
    .sort();
  const files = {};
  for (const name of names) {
    const bytes = await readFile(new URL(name, dir));
    files[name] = [
      createHash('sha1').update(bytes).digest('hex').slice(0, 10),
      bytes.length,
    ];
  }
  await writeFile(
    new URL('manifest.json', dir),
    JSON.stringify({ files }) + '\n',
  );
  return files;
}
