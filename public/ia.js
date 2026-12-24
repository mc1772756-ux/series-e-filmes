// Parte opcional: entende o sentido da frase com um modelo que roda no próprio aparelho.
import { LIBRARY, MODEL, DTYPE, DIMS, searchVectors } from './busca.js';
import { forgetVectors, readData, readDataJson, syncData } from './dados.js';

let loading = null;

// Erro com mensagem própria; os da biblioteca vêm em inglês.
export class AIError extends Error {}
const notReady = () =>
  new AIError('A IA ainda está sendo preparada. Tente amanhã.');

// Servidor que recusa por excesso de pedidos costuma aceitar logo depois: esperas crescentes, em ms.
export const WAITS = [2000, 5000, 12000];

export async function retry(
  task,
  onRetry = () => {},
  waits = WAITS,
  wait = (ms) => new Promise((r) => setTimeout(r, ms)),
) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await task();
    } catch (error) {
      // Erro nosso ou aparelho sem internet: insistir não adianta.
      if (
        error instanceof AIError ||
        globalThis.navigator?.onLine === false ||
        attempt >= waits.length
      )
        throw error;
      onRetry();
      await wait(waits[attempt]);
    }
  }
}

// Um import recusado pode ficar marcado como falho no navegador; por isso o arquivo é pedido antes.
async function loadLibrary() {
  const response = await fetch(LIBRARY);
  if (!response.ok) throw new Error(`Biblioteca recusada: ${response.status}`);
  return import(LIBRARY);
}

// Junta os vetores de todas as faixas.
async function loadVectors() {
  await syncData({ vectors: true });
  const manifest = await readDataJson('manifest.json');
  const names = Object.keys(manifest?.files ?? {}).filter(
    (n) => n.startsWith('vetores/') && n.endsWith('.json'),
  );
  if (!names.length) throw notReady();
  const shards = await Promise.all(
    names.map(async (name) => {
      const index = await readDataJson(name);
      const bin = await (
        await readData(name.replace('.json', '.bin'))
      )?.arrayBuffer();
      if (!index || !bin) throw notReady();
      if (index.model !== MODEL || bin.byteLength !== index.ids.length * DIMS) {
        throw new AIError(
          'Os dados da IA estão desatualizados. Feche e abra o app.',
        );
      }
      return { ids: index.ids, matrix: new Uint8Array(bin) };
    }),
  );
  const ids = shards.flatMap((s) => s.ids);
  const matrix = new Uint8Array(ids.length * DIMS);
  let at = 0;
  for (const shard of shards) {
    matrix.set(shard.matrix, at);
    at += shard.matrix.length;
  }
  return { ids, matrix };
}

export function loadAI(onProgress = () => {}, onRetry = () => {}) {
  loading ??= (async () => {
    // Um depois do outro: se os vetores faltam, não sobra tentativa rodando ao fundo.
    const { ids, matrix } = await loadVectors();
    const { pipeline, env } = await retry(loadLibrary, onRetry);
    env.allowLocalModels = false;
    const files = new Map();
    // Arquivos já baixados ficam guardados: a nova tentativa só busca o que faltou.
    const extract = await retry(
      () =>
        pipeline('feature-extraction', MODEL, {
          dtype: DTYPE,
          progress_callback: (p) => {
            if (p.status !== 'progress') return;
            files.set(p.file, p.loaded);
            onProgress([...files.values()].reduce((a, b) => a + b, 0));
          },
        }),
      onRetry,
    );
    const vectors = new Int8Array(matrix.buffer);
    return async (query) => {
      const output = await extract(`query: ${query}`, {
        pooling: 'mean',
        normalize: true,
      });
      return searchVectors(ids, vectors, output.data);
    };
  })();
  // Uma falha (sem internet, por exemplo) pode ser tentada de novo.
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

export async function removeAI() {
  loading = null;
  await Promise.all(
    ['transformers-cache', 'doramas-ia'].map((name) => caches.delete(name)),
  );
  await forgetVectors();
}
