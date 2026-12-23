const APP = 'doramas-app-v9';
const POSTERS = 'doramas-capas-v1';
// Biblioteca da IA opcional; o modelo em si fica no cache 'transformers-cache'.
const AI = 'doramas-ia';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'lib.js', 'busca.js', 'ia.js', 'recommend.js', 'diary.js', 'diary-lib.js', 'retro.js', 'retro-view.js', 'mapa.js', 'mapa-lib.js', 'phrases.js', 'planner.js', 'marathon.js', 'manifest.webmanifest',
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
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('doramas-') && k !== APP && k !== POSTERS && k !== AI).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// App e catálogo: internet primeiro, cópia salva quando estiver offline.
async function networkFirst(request) {
  const cache = await caches.open(APP);
  try {
    const response = await fetch(request, { cache: 'no-cache' });
    // Falha ao salvar a cópia não pode descartar a resposta da internet.
    if (response.ok) cache.put(request, response.clone()).catch(() => {});
    return response;
  } catch (error) {
    const saved = await cache.match(request, { ignoreSearch: true });
    if (saved) return saved;
    throw error;
  }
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
  if (url.origin === self.location.origin) event.respondWith(networkFirst(event.request));
  else if (url.hostname === 'image.tmdb.org') event.respondWith(cacheFirst(event.request));
  else if (url.hostname === 'cdn.jsdelivr.net') event.respondWith(cacheAlways(event.request));
});
