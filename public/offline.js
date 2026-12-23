// Guarda no aparelho tudo o que o app precisa para funcionar sem internet.
// DADOS e CAPAS não mudam de nome a cada versão: atualizar o app não apaga o que foi baixado.
export const DATA = 'doramas-dados';
export const KEPT = 'doramas-capas-fixas';

export const DATA_FILES = [
  'catalog.json', 'series.json', 'filmes.json', 'episodes.json', 'episodes-series.json',
  'sinopses.json', 'people.json', 'links.json',
  ...Array.from({ length: 128 }, (_, i) => `detalhes/${i}.json`),
].map((file) => 'data/' + file);

export const coverUrl = (poster) => 'https://image.tmdb.org/t/p/w185' + poster;

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  const mb = bytes / 1e6;
  if (mb >= 1000) return `${(mb / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB`;
  return `${mb.toLocaleString('pt-BR', { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`;
}

const full = (error) => error?.name === 'QuotaExceededError';

// Baixa a lista, poucos por vez. Devolve quantos falharam; para se o aparelho encher.
async function each(items, task, signal, progress, size = 6) {
  let next = 0;
  let done = 0;
  let failed = 0;
  let stop = null;
  const worker = async () => {
    while (next < items.length && !stop && !signal?.aborted) {
      const item = items[next++];
      try { await task(item); }
      catch (error) { if (full(error)) stop = error; else failed++; }
      progress?.(++done, items.length);
    }
  };
  await Promise.all(Array.from({ length: size }, worker));
  if (stop) throw stop;
  return failed;
}

// Textos: listas, sinopses, elenco e datas. O navegador só baixa de novo o que mudou.
export async function saveData({ files = DATA_FILES, fetchImpl = fetch, store = caches, signal, progress } = {}) {
  const cache = await store.open(DATA);
  return each(files, async (file) => {
    const res = await fetchImpl(file, { cache: 'no-cache', signal });
    // Arquivo que o catálogo ainda não tem não é falha.
    if (res.status === 404) return;
    if (!res.ok) throw new Error(`Erro ${res.status}`);
    await cache.put(file, res);
  }, signal, progress);
}

// Capas que não são apagadas para dar lugar a outras. As já guardadas não são baixadas de novo.
export async function keepCovers(posters, { fetchImpl = fetch, store = caches, signal, progress } = {}) {
  const cache = await store.open(KEPT);
  const urls = [...new Set(posters.filter(Boolean).map(coverUrl))];
  // Para poucas capas, perguntar uma a uma é bem mais rápido que listar dezenas de milhares.
  let missing;
  if (urls.length > 200) {
    const have = new Set((await cache.keys()).map((r) => r.url));
    missing = urls.filter((url) => !have.has(url));
  } else {
    missing = [];
    for (const url of urls) if (!(await cache.match(url))) missing.push(url);
  }
  const failed = await each(missing, async (url) => {
    const res = await fetchImpl(url, { mode: 'cors', signal });
    if (!res.ok) throw new Error(`Erro ${res.status}`);
    await cache.put(url, res);
  }, signal, progress);
  return { asked: missing.length, failed };
}
