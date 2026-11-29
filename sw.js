// Service Worker v0.81.0 : cache de l'app pour un usage hors ligne (chemins relatifs au dossier du sw.js)
const VERSION = '0.81.0';
const CACHE = 'ambulance-var-v' + VERSION;
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/Factambu192.png',
  './icons/Factambu512.png',
  './ambulance-app/app-core.js',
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

  // Navigation : réseau d'abord, repli sur le cache si hors ligne
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html') || caches.match('./')))
    );
    return;
  }

  // Autres ressources : cache d'abord, puis réseau (et mise en cache si succès)
  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});
