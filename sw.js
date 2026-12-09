/* Squelch offline helper: keeps the app's files on the phone so it opens without a connection.
   Change VERSION whenever index.html changes, so phones pick up the new copy. */
var VERSION = 'squelch-3';
var FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  /* the page itself: try the network first so updates arrive, fall back to the saved copy offline */
  if (e.request.mode === 'navigate') {
    /* no-cache: always check GitHub for a newer page instead of using the browser's 10-minute copy */
    e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) {
      var copy = r.clone(); caches.open(VERSION).then(function (c) { c.put('index.html', copy); });
      return r;
    }).catch(function () { return caches.match('index.html'); }));
    return;
  }
  /* icons and the Google font: use the saved copy, fetch and keep it the first time */
  if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(e.request).then(function (hit) {
      return hit || fetch(e.request).then(function (r) {
        if (r.ok || r.type === 'opaque') { var copy = r.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, copy); }); }
        return r;
      });
    }));
  }
});
