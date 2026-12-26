/* 리릭메이커 서비스워커 — 앱 셸 오프라인 캐시 (네트워크 우선 · 오프라인 폴백) */
var CACHE = 'lyricmaker-v3';
var SHELL = [
  './', './index.html', './css/app.css?v=2', './manifest.json', './og-cover.jpg', './privacy.html',
  './assets/img/splash.jpg', './assets/img/cover.jpg',
  './icons/icon-192.png', './icons/icon-512.png', './icons/favicon-32.png', './icons/apple-touch-icon.png',
  './js/data-meta.js', './js/data-lyrics-ko.js', './js/data-lyrics-enja.js', './js/factory.js',
  './js/i18n.js', './js/audio.js', './js/chords.js', './js/karaoke.js', './js/app.js'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).catch(function () {}).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return; /* 폰트 CDN 등은 네트워크 그대로 */
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.status === 200 && res.type === 'basic') {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || caches.match('./index.html'); });
    })
  );
});
