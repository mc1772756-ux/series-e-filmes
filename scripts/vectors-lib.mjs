import { createHash } from 'node:crypto';
import { MODEL, DIMS, passageText, quantize } from '../public/busca.js';

// Só recalcula a série nova ou com texto alterado. Um vetor por vez: em lote o resultado
// da versão compacta do modelo muda conforme os vizinhos.
export async function updateVectors(shows, details, previous, embed) {
  const old = new Map();
  if (previous.index?.model === MODEL && previous.matrix) {
    previous.index.ids.forEach((id, i) =>
      old.set(id, {
        hash: previous.index.hashes[i],
        vector: previous.matrix.subarray(i * DIMS, (i + 1) * DIMS),
      }),
    );
  }
  const ids = [];
  const hashes = [];
  const matrix = new Uint8Array(shows.length * DIMS);
  let done = 0;
  for (const [i, show] of shows.entries()) {
    const text = passageText(show, details[show.id]);
    const hash = createHash('sha1').update(text).digest('hex').slice(0, 12);
    let vector =
      old.get(show.id)?.hash === hash ? old.get(show.id).vector : null;
    if (!vector) {
      const [values] = await embed([text]);
      vector = new Uint8Array(quantize(values).buffer);
      done++;
    }
    ids.push(show.id);
    hashes.push(hash);
    matrix.set(vector, i * DIMS);
  }
  // Série removida do catálogo também conta como mudança.
  if (old.size !== ids.length) done ||= 1;
  return { done, index: { model: MODEL, ids, hashes }, matrix };
}
