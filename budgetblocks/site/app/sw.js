/* BudgetBlocks — service worker : l'application fonctionne sans connexion.
   Seuls les fichiers de l'application sont mis en cache, jamais les données saisies (elles restent dans le stockage local). */
const VERSION = '__BUILD__'; // remplacé à chaque déploiement par outils/build.py
const DEV = VERSION === '__' + 'BUILD__';
const CACHE = 'budgetblocks-' + VERSION;
const FONTS = ['figtree-latin-400', 'figtree-latin-500', 'figtree-latin-600', 'figtree-latin-700', 'figtree-latin-800', 'figtree-latin-900', 'bricolage-grotesque-latin-700', 'bricolage-grotesque-latin-800']
  .map(f => '../assets/fonts/' + f + '-normal.woff2');
const CORE = ['./', 'manifest.webmanifest', '../assets/app.css', '../assets/app.js', '../assets/fonts/fonts.css', '../assets/logo-3d.webp',
  '../assets/blocky/content.webp', '../assets/blocky/scene.webp', '../assets/favicon.png', '../assets/icons/icon-192.png'].concat(FONTS);

self.addEventListener('install', e => {
  if (DEV) return self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('budgetblocks-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (DEV || req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // page : réseau d'abord (mises à jour immédiates), copie locale si hors connexion
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./', copy)); }
      return res;
    }).catch(() => caches.match('./')));
    return;
  }
  // fichiers : copie locale d'abord (renouvelée à chaque déploiement), sinon réseau
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
