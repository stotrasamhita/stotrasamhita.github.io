/* गीताभ्यासः offline worker, scope /gita/abhyasa/. The page is fetched fresh when
   online (so updates arrive) and served from the cache when not; its CSS, JS,
   verse data and fonts are served from the cache and refreshed behind; the chanted verses are kept once heard. Progress
   is in localStorage, not here. */
// the live site at /, staging at /staging/ (its own cache, under another prefix so neither clears the other's)
var BASE = self.location.pathname.replace(/gita\/abhyasa\/sw\.js$/, ''), STG = BASE !== '/';
var PREFIX = STG ? 'gaabhyasa-staging-' : 'gita-abhyasa-', CACHE = PREFIX + 'v1', PAGE = BASE + 'gita/abhyasa/';
var CORE = [PAGE, BASE + 'data/gita-verses.json', PAGE + 'icon-192.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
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
    if (!url.pathname.startsWith(PAGE)) return;
    e.respondWith(fetch(req).then(function (r) { return keep(PAGE, r); })
      .catch(function () { return caches.match(PAGE); }));
    return;
  }
  // the chanted verses (/gita-vani/): kept once heard; a ranged request is answered from the cache or the network
  if (same && /\.mp3$/.test(url.pathname)) {
    if (req.headers.has('range')) { e.respondWith(caches.match(url.href).then(function (hit) { return hit || fetch(req); })); return; }
    e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req).then(function (r) { if (r.status === 200) keep(req, r); return r; }); }));
    return;
  }
  if (same && !/\.(css|js|json|png|ico|woff2?)$/.test(url.pathname)) return;
  e.respondWith(caches.match(req).then(function (hit) {
    var net = fetch(req).then(function (r) { return keep(req, r); });
    if (hit) { e.waitUntil(net.catch(function () {})); return hit; }
    return net;
  }));
});
