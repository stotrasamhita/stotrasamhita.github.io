/* गीताभ्यासः offline worker, scope /gita/abhyasa/. The page is fetched fresh when
   online (so updates arrive) and served from the cache when not; its CSS, JS,
   verse data and fonts are served from the cache and refreshed behind. Progress
   is in localStorage, not here. */
var CACHE = 'gita-abhyasa-v1';
var CORE = ['/gita/abhyasa/', '/data/gita-verses.json', '/gita/abhyasa/icon-192.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('gita-abhyasa-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function keep(req, res) {
  if (res && (res.ok || res.type === 'opaque')) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
  return res;
}
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url), same = url.origin === location.origin;
  var font = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!same && !font) return;                      // analytics and the rest: straight to the network
  if (req.mode === 'navigate') {
    if (!url.pathname.startsWith('/gita/abhyasa/')) return;
    e.respondWith(fetch(req).then(function (r) { return keep('/gita/abhyasa/', r); })
      .catch(function () { return caches.match('/gita/abhyasa/'); }));
    return;
  }
  if (same && !/\.(css|js|json|png|ico|woff2?)$/.test(url.pathname)) return;
  e.respondWith(caches.match(req).then(function (hit) {
    var net = fetch(req).then(function (r) { return keep(req, r); });
    if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
    return net;
  }));
});
