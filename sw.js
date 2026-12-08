// Service worker: tutto in cache per usare l'app offline in palestra.
// Generato da tools/gensw.py: non modificare la lista a mano.
const VERSION = 'amas-3939f5c312';
const ASSETS = [
 "./",
 "index.html",
 "manifest.webmanifest",
 "js/export.js",
 "js/heatmap.js",
 "js/legend.js",
 "js/main.js",
 "js/match.js",
 "js/metrics.js",
 "js/roster.js",
 "js/store.js",
 "js/ui.js",
 "js/views/home.js",
 "js/views/lineup.js",
 "js/views/live.js",
 "js/views/report.js",
 "js/views/setup.js",
 "css/app.css",
 "fonts/saira-cond-600.woff2",
 "fonts/saira-cond-800.woff2",
 "fonts/saira.woff2",
 "vendor/xlsx.mini.min.js",
 "assets/icon-192.png",
 "assets/icon-512.png",
 "assets/logo.jpg",
 "assets/players/andrea-de-martino.jpg",
 "assets/players/andrea-sette.jpg",
 "assets/players/claudio-sette.jpg",
 "assets/players/daniele-telegrafo.jpg",
 "assets/players/davide-de-palma.jpg",
 "assets/players/davide-portino.jpg",
 "assets/players/domenico-saracino.jpg",
 "assets/players/donato-del-basso.jpg",
 "assets/players/federico-piccinno.jpg",
 "assets/players/federico-vasco.jpg",
 "assets/players/francesco-le-grazie.jpg",
 "assets/players/galileo-ceglie.jpg",
 "assets/players/lorenzo-erbi.jpg",
 "assets/players/luca-tambone.jpg",
 "assets/players/luigi-bardi.jpg",
 "assets/players/marco-leonardo-marino.jpg",
 "assets/players/matteo-bellomo.jpg",
 "assets/players/matteo-serviddio.jpg",
 "assets/players/mattia-sblendorio.jpg",
 "assets/players/nicolo-costante.jpg",
 "assets/players/nicolo-spizzico.jpg",
 "assets/players/paolo-fiore.jpg",
 "assets/players/pietro-de-giglio.jpg",
 "assets/players/vincenzo-ancona.jpg",
 "assets/players/vito-girone.jpg"
];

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
