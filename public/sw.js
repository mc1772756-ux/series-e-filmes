const APP = 'doramas-app-v16';
const POSTERS = 'doramas-capas-v1';
// Dados e capas guardadas não mudam de nome a cada versão (os mesmos nomes de offline.js).
const DATA = 'doramas-dados';
const KEPT = 'doramas-capas-fixas';
// Biblioteca da IA opcional; o modelo em si fica no cache 'transformers-cache'.
const AI = 'doramas-ia';
const FILES = ['./', 'index.html', 'styles.css', 'temas.css', 'temas.js', 'app.js', 'lib.js', 'offline.js', 'busca.js', 'details.js', 'ia.js', 'recommend.js', 'diary.js', 'diary-lib.js', 'retro.js', 'retro-view.js', 'mapa.js', 'mapa-lib.js', 'phrases.js', 'planner.js', 'marathon.js', 'webtoon.js', 'manifest.webmanifest',
  'fonts/bangers-latin-400-normal.woff2', 'fonts/comic-neue-latin-400-normal.woff2', 'fonts/comic-neue-latin-700-normal.woff2',
  'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(APP)
    .then(async (c) => {
      // O GitHub Pages guarda arquivos por 10 minutos: sem isto, a instalação mistura versões.
      await c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
      // Uma falha no catálogo não pode impedir a instalação. O resto dos dados a tela baixa depois,
      // sem prender a instalação.
      const data = await caches.open(DATA);
      await data.add(new Request('data/catalog.json', { cache: 'reload' })).catch(() => {});
    })
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then(async (keys) => {
      const old = keys.filter((k) => k.startsWith('doramas-') && ![APP, POSTERS, AI, DATA, KEPT].includes(k));
      // Os dados guardados por versões antigas passam para o cache de dados, para seguirem offline.
      const data = await caches.open(DATA);
      for (const name of old) {
        // Falha aqui (falta de espaço, por exemplo) não pode travar a troca de versão.
        try {
          const before = await caches.open(name);
          for (const request of await before.keys()) {
            if (request.url.includes('/data/') && !(await data.match(request))) await data.put(request, await before.match(request));
          }
        } catch { /* os dados são baixados de novo quando houver internet */ }
      }
      await Promise.all(old.map((k) => caches.delete(k)));
    })
    .then(() => self.clients.claim()));
});

// App e catálogo: internet primeiro. Sem internet, ou se ela demorar, vale a cópia salva.
const SLOW = 3000;
// Telas abertas pela cópia salva: o resto vem dela também, na hora e sem misturar versões.
const fromCopy = new Set();

async function networkFirst(event) {
  const { request } = event;
  const cache = await caches.open(request.url.includes('/data/') ? DATA : APP);
  let stored;
  // A resposta só vale depois de baixada inteira: internet fraca costuma travar no meio.
  const network = fetch(request, { cache: 'no-cache' }).then(async (response) => {
    // Redirecionamento de página segue como veio: não dá para copiar.
    if (response.type === 'opaqueredirect') return response;
    const copy = new Response(await response.blob(), response);
    // Falha ao salvar a cópia não pode descartar a resposta da internet.
    if (copy.ok) stored = cache.put(request, copy.clone()).catch(() => {});
    return copy;
  });
  // Mesmo que a tela já tenha a cópia antiga, o download continua e a atualiza.
  event.waitUntil(network.then(() => stored).catch(() => {}));

  const saved = await cache.match(request, { ignoreSearch: true });
  // Os dois arquivos da IA precisam ser da mesma versão: esperam a internet.
  if (!saved) return network;
  if (request.url.includes('/data/vetores.')) return network.then((r) => (r.ok ? r : saved), () => saved);

  const page = request.mode === 'navigate';
  const data = request.url.includes('/data/');
  if (!page && fromCopy.has(event.clientId)) return saved;
  const useSaved = () => { if (page) fromCopy.add(event.resultingClientId); return saved; };
  let timer;
  const slow = new Promise((resolve) => { timer = setTimeout(() => resolve(null), page || data ? SLOW : SLOW * 3); });
  const response = await Promise.race([network.catch(() => null), slow]);
  clearTimeout(timer);
  // Erro do servidor (inclusive um 404 no meio de uma publicação) não vale mais que a cópia.
  return response?.ok || response?.type === 'opaqueredirect' ? response : useSaved();
}

// Capas não mudam: cópia salva primeiro, com limite de quantidade.
async function cacheFirst(request) {
  const kept = await (await caches.open(KEPT)).match(request);
  if (kept) return kept;
  const cache = await caches.open(POSTERS);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) {
    // Aparelho cheio não pode esconder a capa.
    await cache.put(request, response.clone()).catch(() => {});
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - 1500)).map((k) => cache.delete(k)));
  }
  return response;
}

// Arquivos de versão fixa: cópia salva primeiro, sem limite.
async function cacheAlways(request) {
  const cache = await caches.open(AI);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone()).catch(() => {});
  return response;
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  // Downloads para uso sem internet guardam a própria cópia.
  if (event.request.headers.has('x-direto') || (url.hostname === 'image.tmdb.org' && event.request.cache === 'no-store')) return;
  if (url.origin === self.location.origin) event.respondWith(networkFirst(event));
  else if (url.hostname === 'image.tmdb.org') event.respondWith(cacheFirst(event.request));
  else if (url.hostname === 'cdn.jsdelivr.net') event.respondWith(cacheAlways(event.request));
});
