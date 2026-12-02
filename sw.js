const V = 'jol-v2';
const SHELL = ['./', 'index.html', 'css/style.css', 'manifest.json',
  'js/app.js', 'js/config.js', 'js/store.js', 'js/geo.js', 'js/state.js',
  'js/rules.js', 'js/osm.js', 'js/map.js', 'js/ui.js', 'js/baatyr.js', 'img/jol-logo.svg', 'img/baatyr.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => { const copy = r.clone(); caches.open(V).then((c) => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request))
  );
});
