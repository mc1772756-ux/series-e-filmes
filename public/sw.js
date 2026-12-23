const APP = 'doramas-app-v7';
const POSTERS = 'doramas-capas-v1';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'lib.js', 'recommend.js', 'diary.js', 'diary-lib.js', 'retro.js', 'retro-view.js', 'mapa.js', 'mapa-lib.js', 'phrases.js', 'planner.js', 'marathon.js', 'manifest.webmanifest',
  'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(APP)
    .then(async (c) => {
      await c.addAll(FILES);
      // Uma falha no catálogo não pode impedir a instalação.
      await c.add('data/catalog.json').catch(() => {});
      await c.add('data/episodes.json').catch(() => {});
      // Elenco e adaptações (mapa e retrospectiva).
      await Promise.all(['data/people.json', 'data/links.json'].map((f) => c.add(f).catch(() => {})));
    })
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('doramas-') && k !== APP && k !== POSTERS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// App e catálogo: internet primeiro, cópia salva quando estiver offline.
async function networkFirst(request) {
  const cache = await caches.open(APP);
  try {
    const response = await fetch(request);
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

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (url.origin === self.location.origin) event.respondWith(networkFirst(event.request));
  else if (url.hostname === 'image.tmdb.org') event.respondWith(cacheFirst(event.request));
});
