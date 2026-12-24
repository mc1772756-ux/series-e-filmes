import { writeManifest } from './manifest-lib.mjs';
import { DATA } from './store-lib.mjs';

const files = Object.values(await writeManifest(DATA));
console.log(
  `${files.length} arquivos, ${(files.reduce((sum, f) => sum + f[1], 0) / 1e6).toFixed(1)} MB`,
);
