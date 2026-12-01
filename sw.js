// Service worker: offline support. Bump VERSION when files change.
// Only the cache of app files is replaced on update; recordings (IndexedDB)
// and progress (localStorage) are never touched.
const VERSION = 'diksiyon-v1.0.0';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'css/app.css', 'css/fonts.css',
  'js/app.js', 'js/util.js', 'js/store.js', 'js/audio.js', 'js/scope.js', 'js/speech.js', 'js/recorder.js',
  'js/takes.js', 'js/data.js', 'js/book.js', 'js/breath.js', 'js/chart.js', 'js/soundmap.js', 'js/views.js',
  'books/tr.html', 'books/en.html', 'data/sounds-tr.json', 'data/sounds-en.json',
  'assets/img/vocal-tract.svg', 'assets/img/ses-yolu-tr.svg', 'assets/img/ses-yolu-en.svg',
  'assets/img/cikis-noktalari-tr.svg', 'assets/img/cikis-noktalari-en.svg',
  'assets/icons/icon.svg', 'assets/icons/icon-192.png', 'assets/icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('diksiyon-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // stale-while-revalidate: instant from cache, refreshed in the background
  e.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then(res => {
      if (res.ok && res.type === 'basic') cache.put(req, res.clone());
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
