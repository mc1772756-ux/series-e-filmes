// Leitura dos dados do catálogo: cópia no aparelho primeiro, atualizada só no que mudou.
// Formato em docs/formato-catalogo.md.
export const DATA_CACHE = 'doramas-dados';
const PARALLEL = 6;

const url = (name) => 'data/' + name;
const idNumber = (id) => Number(String(id).replace(/^tmdb-m?/, ''));
export const shardOf = (id) => Math.floor(idNumber(id) / 10000);

// Sem Cache Storage (modo privado, por exemplo) o app segue pela internet.
const open = async () => {
  try {
    return await globalThis.caches.open(DATA_CACHE);
  } catch {
    return null;
  }
};

// Wifi com tela de login responde 200 com uma página no lugar do arquivo.
const usable = (res) =>
  res.ok && !(res.headers.get('content-type') ?? '').includes('text/html');

// Devolve o conteúdo do arquivo como Response, ou null se não há cópia nem internet.
export async function readData(name) {
  const cache = await open();
  const saved = await cache?.match(url(name));
  // Cópia estragada gravada por uma versão anterior é ignorada.
  if (saved && usable(saved)) return saved;
  try {
    const res = await fetch(url(name), { cache: 'no-cache' });
    if (!usable(res)) return null;
    await cache?.put(url(name), res.clone()).catch(() => {});
    return res;
  } catch {
    return null;
  }
}

export async function readDataJson(name, fallback = null) {
  try {
    return (await (await readData(name))?.json()) ?? fallback;
  } catch {
    return fallback;
  }
}

// A cópia guardada é a mesma da lista do servidor? (a marca de manifest-lib.mjs)
async function same(copy, [mark, size]) {
  // Sem como conferir (ou se a leitura falhar), o arquivo é baixado de novo.
  try {
    const bytes = await copy.arrayBuffer();
    if (bytes.byteLength !== size) return false;
    const hash = await crypto.subtle.digest('SHA-1', bytes);
    const start = [...new Uint8Array(hash, 0, mark.length / 2)];
    const hex = start.map((b) => b.toString(16).padStart(2, '0')).join('');
    return hex === mark;
  } catch {
    return false;
  }
}

// Baixa o que mudou desde a última vez. `vectors` inclui os da busca por IA (depois disso
// eles continuam atualizados). `spare(nome)` diz o que este aparelho não precisa baixar.
// Chame ao abrir o app, depois da tela pronta.
export function syncData(options) {
  // Uma de cada vez: duas juntas apagariam o registro uma da outra.
  const next = running.then(() => sync(options));
  running = next.catch(() => {});
  return next;
}

let running = Promise.resolve();

// Apaga os dados da busca por IA e para de atualizá-los.
export function forgetVectors() {
  // Espera a atualização em andamento: ela gravaria os arquivos de novo.
  const next = running.then(dropVectors);
  running = next.catch(() => {});
  return next;
}

async function dropVectors() {
  const cache = await open();
  if (!cache) return;
  const saved = await cache.match(url('manifest.json'));
  const files = (await saved?.json().catch(() => null))?.files ?? {};
  const rest = {};
  for (const [name, mark] of Object.entries(files)) {
    if (!name.startsWith('vetores/')) rest[name] = mark;
  }
  // Pelos arquivos guardados, não pela lista: um download interrompido fica fora dela.
  for (const request of await cache.keys())
    if (request.url.includes('/data/vetores/')) await cache.delete(request);
  await cache.put(
    url('manifest.json'),
    new Response(JSON.stringify({ files: rest })),
  );
}

async function sync({
  vectors = false,
  spare = () => false,
  onProgress = () => {},
} = {}) {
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
  const local =
    (await (await cache.match(url('manifest.json')))?.json().then(
      (m) => m.files,
      () => ({}),
    )) ?? {};
  const wanted = Object.keys(remote).filter(
    (n) => n in local || (n.startsWith('vetores/') ? vectors : !spare(n)),
  );
  const pending = [];
  for (const name of wanted) {
    const copy = await cache.match(url(name));
    if (!copy || !usable(copy)) pending.push(name);
    else if (
      local[name]?.[0] !== remote[name][0] &&
      // A tela pode ter acabado de baixar o arquivo, ainda sem registro.
      !(await same(copy, remote[name]))
    )
      pending.push(name);
  }
  const have = Object.fromEntries(
    wanted.filter((n) => !pending.includes(n)).map((n) => [n, remote[n]]),
  );
  let done = 0;
  let failed = 0;
  const worker = async (queue) => {
    for (let name; (name = queue.shift()); ) {
      try {
        // A marca no endereço evita receber a versão antiga guardada pelo servidor.
        const res = await fetch(`${url(name)}?v=${remote[name][0]}`, {
          cache: 'no-cache',
        });
        if (!usable(res)) throw new Error(res.status);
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
  await Promise.all(
    Object.keys(local)
      .filter((n) => !(n in remote))
      .map((n) => cache.delete(url(n))),
  );
  // Sobras do formato antigo só saem quando o novo chegou inteiro.
  if (!failed) {
    for (const request of (await cache.keys?.()) ?? []) {
      const name = new URL(request.url).pathname.split('/data/')[1];
      if (name && name !== 'manifest.json' && !(name in remote))
        await cache.delete(request);
    }
  }
  await cache
    .put(url('manifest.json'), new Response(JSON.stringify({ files: have })))
    .catch(() => {});
  return { updated: pending.length - failed, failed };
}

const groups = (ids, keyOf) => [...new Set(ids.map(keyOf))];

// Junta os arquivos pedidos; `missing` diz se algum deles não existe.
async function readGroups(folder, keys) {
  const files = await Promise.all(
    keys.map((k) => readDataJson(`${folder}/${k}.json`)),
  );
  return { found: Object.assign({}, ...files), missing: files.includes(null) };
}

// { id: { o: sinopse } } dos títulos pedidos.
export async function loadSynopses(ids) {
  const wanted = ids.filter((id) => id.startsWith('tmdb-'));
  const { found, missing } = await readGroups(
    'sinopses',
    groups(wanted, shardOf),
  );
  // Catálogo ainda no formato antigo (só doramas).
  const old = missing ? await readDataJson('sinopses.json', {}) : {};
  return Object.fromEntries(
    wanted
      .map((id) => [id, found[id] ? { o: found[id] } : old[id]])
      .filter(([, v]) => v),
  );
}

// Só os códigos de elenco, direção e roteiro, sem os nomes: serve para o catálogo inteiro.
export async function loadCast(ids) {
  const wanted = ids.filter((id) => id.startsWith('tmdb-'));
  const { found, missing } = await readGroups(
    'elenco',
    groups(wanted, shardOf),
  );
  return { shows: found, missing };
}

// { people: {id: {name, photo}} } só das pessoas pedidas (e vizinhas de arquivo).
export async function loadNames(ids) {
  const { found, missing } = await readGroups(
    'pessoas',
    groups(ids, (id) => id % 64),
  );
  return { people: found, missing };
}

// { people: {id: {name, photo}}, shows: {id: {cast, directors, writers}} } dos títulos pedidos.
export async function loadCredits(ids) {
  const wanted = ids.filter((id) => id.startsWith('tmdb-'));
  const { found, missing } = await readGroups(
    'elenco',
    groups(wanted, shardOf),
  );
  const old = missing ? await readDataJson('people.json') : null;
  const shows = Object.fromEntries(
    wanted
      .map((id) => [id, found[id] ?? old?.shows?.[id]])
      .filter(([, v]) => v),
  );
  const persons = Object.values(shows).flatMap((c) => [
    ...(c.cast ?? []),
    ...(c.directors ?? []),
    ...(c.writers ?? []),
  ]);
  const { found: people, missing: noNames } = await readGroups(
    'pessoas',
    groups(persons, (id) => id % 64),
  );
  return {
    people: { ...old?.people, ...people },
    shows,
    missing: missing || noNames,
  };
}
