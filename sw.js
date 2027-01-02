// Jeu hors ligne : tout est mis en cache à l'installation, puis servi depuis le cache.
// VERSION est réécrite par le déploiement : c'est ce changement qui déclenche la mise à jour.
const VERSION = 'locale';
const CACHE = `rush-parcels-${VERSION}`;
const FICHIERS = [
  './',
  'assets/palette.svg',
  'css/style.css',
  'icons/icone-192.png',
  'icons/icone-512.png',
  'icons/icone-masque-512.png',
  'index.html',
  'js/accuse.js', 'js/app.js',
  'js/dessins.js',
  'js/chrono.js',
  'js/depart.js', 'js/depots.js', 'js/defis.js',
  'js/compteurs.js',
  'js/effets.js',
  'js/engine.js',
  'js/habillages.js',
  'js/icones.js',
  'js/indice.js',
  'js/installer.js',
  'js/jour.js',
  'js/maintenance.js',
  'js/maj.js',
  'js/medailles.js',
  'js/refs.js',
  'js/rideau.js',
  'js/mention.js',
  'js/notes.js',
  'js/paliers.js',
  'js/partie.js',
  'js/piste.js',
  'js/primes.js',
  'js/progression.js',
  'js/sansfaute.js', 'js/situations.js',
  'js/solver.js',
  'js/stats.js',
  'js/surprise.js',
  'js/tournees.js',
  'js/version.js',
  'levels-jour.json',
  'levels-2.json',
  'levels-palettes-2.json',
  'levels-fragiles-2.json',
  'levels-doubles-2.json',
  'levels-palettes.json',
  'levels-fragiles.json',
  'levels-doubles.json',
  'levels.json',
  'logo/am31-masque-contour.png',
  'logo/am31-masque-reflets.png',
  'logo/am31-masque-remplissage.png',
  'manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  // « reload » : ne pas figer dans le cache une vieille copie gardée par le navigateur.
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // Le domaine github.io est partagé entre tes applis : on ne supprime que nos propres caches.
  e.waitUntil(caches.keys()
    .then((noms) => Promise.all(noms.filter((n) => n.startsWith('rush-parcels-') && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(e.request, { ignoreSearch: true }))
    .then((r) => r ?? fetch(e.request)));
});
