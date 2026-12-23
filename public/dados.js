// Leitura dos dados do catálogo: cópia no aparelho primeiro, atualizada só no que mudou.
// Formato em docs/formato-catalogo.md.
export const DATA_CACHE = 'doramas-dados';
const PARALLEL = 6;

const url = (name) => 'data/' + name;
const idNumber = (id) => Number(String(id).replace(/^tmdb-m?/, ''));
export const shardOf = (id) => Math.floor(idNumber(id) / 10000);

// Sem Cache Storage (modo privado, por exemplo) o app segue pela internet.
const open = async () => { try { return await globalThis.caches.open(DATA_CACHE); } catch { return null; } };

// Devolve o conteúdo do arquivo como Response, ou null se não há cópia nem internet.
export async function readData(name) {
  const cache = await open();
  const saved = await cache?.match(url(name));
  if (saved) return saved;
  try {
    const res = await fetch(url(name), { cache: 'no-cache' });
    if (!res.ok) return null;
    await cache?.put(url(name), res.clone()).catch(() => {});
    return res;
  } catch {
    return null;
  }
}

export async function readDataJson(name, fallback = null) {
  try {
    return await (await readData(name))?.json() ?? fallback;
  } catch {
    return fallback;
  }
}

// Baixa o que mudou desde a última vez. `vectors` inclui os da busca por IA (depois disso
// eles continuam atualizados). Chame ao abrir o app, depois da tela pronta.
export function syncData(options) {
  // Uma de cada vez: duas juntas apagariam o registro uma da outra.
  const next = running.then(() => sync(options));
  running = next.catch(() => {});
  return next;
}

let running = Promise.resolve();

async function sync({ vectors = false, onProgress = () => {} } = {}) {
  const cache = await open();
  if (!cache) return null;
  let remote;
  try {
    const res = await fetch(url('manifest.json'), { cache: 'no-cache' });
    if (!res.ok) return null;
    remote = (await res.json()).files;
  } catch {
    return null;
  }
  const local = await (await cache.match(url('manifest.json')))?.json().then((m) => m.files, () => ({})) ?? {};
  const wanted = Object.keys(remote).filter((n) => vectors || !n.startsWith('vetores/') || n in local);
  const pending = [];
  for (const name of wanted) {
    if (local[name]?.[0] !== remote[name][0] || !(await cache.match(url(name)))) pending.push(name);
  }
  const have = Object.fromEntries(wanted.filter((n) => !pending.includes(n)).map((n) => [n, remote[n]]));
  let done = 0;
  let failed = 0;
  const worker = async (queue) => {
    for (let name; (name = queue.shift());) {
      try {
        const res = await fetch(url(name), { cache: 'no-cache' });
        if (!res.ok) throw new Error(res.status);
        await cache.put(url(name), res);
        have[name] = remote[name];
      } catch {
        // Fica a cópia anterior; tenta de novo na próxima abertura.
        if (local[name]) have[name] = local[name];
        failed++;
      }
      onProgress(++done, pending.length);
    }
  };
  const queue = [...pending];
  await Promise.all(Array.from({ length: PARALLEL }, () => worker(queue)));
  // Apaga o que saiu do catálogo.
  await Promise.all(Object.keys(local).filter((n) => !(n in remote)).map((n) => cache.delete(url(n))));
  await cache.put(url('manifest.json'), new Response(JSON.stringify({ files: have }))).catch(() => {});
  return { updated: pending.length - failed, failed };
}

const groups = (ids, keyOf) => [...new Set(ids.map(keyOf))];
const readGroups = async (folder, keys) =>
  Object.assign({}, ...await Promise.all(keys.map((k) => readDataJson(`${folder}/${k}.json`, {}))));

// { id: { o: sinopse } } dos títulos pedidos.
export async function loadSynopses(ids) {
  const found = await readGroups('sinopses', groups(ids.filter((id) => id.startsWith('tmdb-')), shardOf));
  return Object.fromEntries(ids.filter((id) => found[id]).map((id) => [id, { o: found[id] }]));
}

// { people: {id: {name, photo}}, shows: {id: {cast, directors, writers}} } dos títulos pedidos.
export async function loadCredits(ids) {
  const found = await readGroups('elenco', groups(ids.filter((id) => id.startsWith('tmdb-')), shardOf));
  const shows = Object.fromEntries(ids.filter((id) => found[id]).map((id) => [id, found[id]]));
  const persons = Object.values(shows).flatMap((c) => [...c.cast, ...c.directors, ...c.writers]);
  const people = await readGroups('pessoas', groups(persons, (id) => id % 64));
  return { people, shows };
}
