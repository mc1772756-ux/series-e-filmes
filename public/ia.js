// Parte opcional: entende o sentido da frase com um modelo que roda no próprio aparelho.
import { LIBRARY, MODEL, DTYPE, DIMS, searchVectors } from './busca.js';

let loading = null;

// Erro com mensagem própria; os da biblioteca vêm em inglês.
export class AIError extends Error {}
const notReady = () => new AIError('A IA ainda está sendo preparada. Tente amanhã.');

export function loadAI(onProgress = () => {}) {
  loading ??= (async () => {
    const [{ pipeline, env }, index, matrix] = await Promise.all([
      import(LIBRARY),
      fetch('data/vetores.json').then((r) => { if (!r.ok) throw notReady(); return r.json(); }),
      fetch('data/vetores.bin').then((r) => { if (!r.ok) throw notReady(); return r.arrayBuffer(); }),
    ]);
    if (index.model !== MODEL || matrix.byteLength !== index.ids.length * DIMS) throw new AIError('Os dados da IA estão desatualizados. Feche e abra o app.');
    env.allowLocalModels = false;
    const files = new Map();
    const extract = await pipeline('feature-extraction', MODEL, {
      dtype: DTYPE,
      progress_callback: (p) => {
        if (p.status !== 'progress') return;
        files.set(p.file, p.loaded);
        onProgress([...files.values()].reduce((a, b) => a + b, 0));
      },
    });
    const vectors = new Int8Array(matrix);
    return async (query) => {
      const output = await extract(`query: ${query}`, { pooling: 'mean', normalize: true });
      return searchVectors(index.ids, vectors, output.data);
    };
  })();
  // Uma falha (sem internet, por exemplo) pode ser tentada de novo.
  loading.catch(() => { loading = null; });
  return loading;
}

export async function removeAI() {
  loading = null;
  await Promise.all(['transformers-cache', 'doramas-ia'].map((name) => caches.delete(name)));
}
