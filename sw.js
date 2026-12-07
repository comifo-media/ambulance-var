// Service Worker v0.85.3 : cache de l'app pour un usage hors ligne (chemins relatifs au dossier du sw.js)
const VERSION = '0.85.3';
const CACHE = 'ambulance-var-v' + VERSION;
const ASSETS = [
  './',
  './index.html',
  './index2.html',
  './ambu.html',
  './vsl.html',
  './tarifs.html',
  './hopitaux.html',
  './codes.html',
  './manifest.json',
  './icons/Factambu192.png',
  './icons/Factambu512.png',
  './ambulance-app/app-core.js',
  './ambulance-app/codes-lock.js',
  './ambulance-app/app-hopitaux.js',
  './ambulance-app/app-vsl.js',
  './ambulance-app/tarifs.js',
  './ambulance-app/style.css',
  './ambulance-app/referentiel-data.js',
  './ambulance-app/hopitaux-data.js',
  './ambulance-app/icons/vsl.svg',
  './ambulance-app/icons/ambu.svg'
];

// Hôte des codes d'accès (Gist) : toujours le réseau, jamais le cache
const BYPASS_HOSTS = ['gist.githubusercontent.com'];

// Types traités en réseau d'abord (repli cache hors ligne)
const NETWORK_FIRST_EXT = /\.(html?|js|css)$/i;
// Types traités en cache d'abord (images, icônes, polices)
const CACHE_FIRST_EXT = /\.(png|jpe?g|gif|webp|svg|ico|woff2?|ttf|otf)$/i;

// Install : pré-cache de tous les fichiers de l'application
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

// Activate : suppression des anciens caches et prise de contrôle immédiate
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord : tente le réseau, met à jour le cache, sinon sert le cache
function networkFirst(req, cacheKey) {
  return fetch(req)
    .then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(cacheKey || req, copy));
      }
      return res;
    })
    .catch(() => caches.match(cacheKey || req).then((r) => r || caches.match(req)));
}

// Cache d'abord : sert le cache, sinon le réseau (et mise en cache si succès)
function cacheFirst(req) {
  return caches.match(req).then((cached) => cached || fetch(req).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  }));
}

// Fetch : même origine uniquement, sauf l'hôte Gist géré ci-dessous
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Gist : requête réseau directe, sans passer par le cache ni le repli hors ligne
  if (BYPASS_HOSTS.includes(url.hostname)) {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Navigation : réseau d'abord, repli sur index.html en cache si hors ligne
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, './index.html').catch(() => caches.match('./index.html') || caches.match('./')));
    return;
  }

  // HTML, JS, CSS : réseau d'abord
  if (NETWORK_FIRST_EXT.test(url.pathname)) {
    event.respondWith(networkFirst(req));
    return;
  }

  // Images, icônes, polices : cache d'abord
  if (CACHE_FIRST_EXT.test(url.pathname)) {
    event.respondWith(cacheFirst(req));
    return;
  }

  // Autres ressources de même origine : cache d'abord
  event.respondWith(cacheFirst(req));
});
