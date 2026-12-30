/* Market Square service worker: makes the site installable and fast on slow data. */
const V = 'ms-v3', CORE = ['index.html', 'css/base.css', 'css/app.css', 'js/config.js', 'js/data.js', 'js/i18n.js', 'js/common.js', 'js/api.js', 'js/api-cf.js', 'js/app.js', 'images/logo-mark.svg', 'images/logo.svg'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(V).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request).then((m) => m || caches.match('index.html'))));
});
