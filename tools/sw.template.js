// Service worker: tutto in cache per usare l'app offline in palestra.
// Generato da tools/gensw.py: non modificare la lista a mano.
const VERSION = 'amas-/*HASH*/';
const ASSETS = /*ASSETS*/[];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Archivio partite: prima la rete (così si vedono le nuove), poi la cache.
  if (url.pathname.includes('/data/')) {
    e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request)));
    return;
  }
  // App: sempre dalla cache di questa versione (file coerenti tra loro, funziona offline).
  // Un deploy nuovo cambia VERSION: il nuovo service worker riscarica tutto e la pagina si ricarica.
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true }))
    .then((hit) => hit || fetch(e.request)));
});
