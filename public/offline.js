// Guarda no aparelho tudo o que o app precisa para funcionar sem internet.
// DADOS e CAPAS não mudam de nome a cada versão: atualizar o app não apaga o que foi baixado.
export const DATA = 'doramas-dados';
export const KEPT = 'doramas-capas-fixas';
// Capas vistas ao navegar: o service worker apaga as mais antigas quando passam do limite.
export const BROWSED = 'doramas-capas-v1';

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

// Pedido marcado assim vai direto à internet, sem a cópia do service worker (ver sw.js).
export const DIRECT = { 'x-direto': '1' };

// Textos: listas, sinopses, elenco e datas. `stamps` diz a versão de cada arquivo e `saved`
// guarda a versão já baixada: só o que mudou (ou falhou) é baixado.
export async function saveData({ files = DATA_FILES, stamps = {}, saved = {}, fetchImpl = fetch, store = caches, signal, progress } = {}) {
  const cache = await store.open(DATA);
  const pending = [];
  for (const file of files) {
    if (stamps[file] === undefined || saved[file] !== stamps[file] || !(await cache.match(file))) pending.push(file);
  }
  return each(pending, async (file) => {
    const res = await fetchImpl(file, { cache: 'no-cache', headers: DIRECT, signal });
    // Arquivo que o catálogo ainda não tem não é falha.
    if (res.status === 404) return;
    if (!res.ok) throw new Error(`Erro ${res.status}`);
    await cache.put(file, res);
    saved[file] = stamps[file];
  }, signal, progress);
}

// Apaga as capas de títulos que saíram do catálogo (ou que trocaram de capa).
export async function pruneCovers(posters, { store = caches, names = [KEPT, BROWSED] } = {}) {
  const valid = new Set(posters.filter(Boolean).map(coverUrl));
  let removed = 0;
  for (const name of names) {
    const cache = await store.open(name);
    for (const request of await cache.keys()) {
      if (!valid.has(request.url)) { await cache.delete(request.url); removed++; }
    }
  }
  return removed;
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
    // no-store: o service worker não guarda uma segunda cópia.
    const res = await fetchImpl(url, { mode: 'cors', cache: 'no-store', signal });
    if (!res.ok) throw new Error(`Erro ${res.status}`);
    await cache.put(url, res);
  }, signal, progress);
  return { asked: missing.length, failed };
}
