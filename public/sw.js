const APP = 'doramas-app-v14';
const POSTERS = 'doramas-capas-v1';
// Biblioteca da IA opcional; o modelo em si fica no cache 'transformers-cache'.
const AI = 'doramas-ia';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'lib.js', 'busca.js', 'ia.js', 'recommend.js', 'diary.js', 'diary-lib.js', 'retro.js', 'retro-view.js', 'mapa.js', 'mapa-lib.js', 'phrases.js', 'planner.js', 'marathon.js', 'webtoon.js', 'manifest.webmanifest',
  'fonts/bangers-latin-400-normal.woff2', 'fonts/comic-neue-latin-400-normal.woff2', 'fonts/comic-neue-latin-700-normal.woff2',
  'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(APP)
    .then(async (c) => {
      // O GitHub Pages guarda arquivos por 10 minutos: sem isto, a instalação mistura versões.
      await c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
      // Uma falha no catálogo não pode impedir a instalação.
      await c.add(new Request('data/catalog.json', { cache: 'reload' })).catch(() => {});
      await c.add(new Request('data/sinopses.json', { cache: 'reload' })).catch(() => {});
      await c.add(new Request('data/episodes.json', { cache: 'reload' })).catch(() => {});
      // Elenco e adaptações (mapa e retrospectiva).
      await Promise.all(['data/people.json', 'data/links.json'].map((f) => c.add(new Request(f, { cache: 'reload' })).catch(() => {})));
    })
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then(async (keys) => {
      const old = keys.filter((k) => k.startsWith('doramas-') && k !== APP && k !== POSTERS && k !== AI);
      // Os arquivos da IA só são baixados quando usados: passam para a versão nova, para seguirem offline.
      const cache = await caches.open(APP);
      for (const name of old) {
        // Falha aqui (falta de espaço, por exemplo) não pode travar a troca de versão.
        try {
          const before = await caches.open(name);
          for (const request of await before.keys()) {
            if (request.url.includes('/data/vetores.') && !(await cache.match(request))) await cache.put(request, await before.match(request));
          }
        } catch { /* a IA baixa os arquivos de novo quando houver internet */ }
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
  const cache = await caches.open(APP);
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
  const cache = await caches.open(POSTERS);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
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
  if (url.origin === self.location.origin) event.respondWith(networkFirst(event));
  else if (url.hostname === 'image.tmdb.org') event.respondWith(cacheFirst(event.request));
  else if (url.hostname === 'cdn.jsdelivr.net') event.respondWith(cacheAlways(event.request));
});
