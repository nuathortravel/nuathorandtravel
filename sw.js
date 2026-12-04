/* NUA Tour & Travel — service worker. BERKAS OTOMATIS dari tools/sw.template.js.
 * Hanya aset aplikasi yang disimpan. Permintaan ke server (Apps Script) dan situs lain tidak pernah di-cache.
 */
'use strict';
var VERSI = 'e00c50a37fcd';
var NAMA = 'nua-aset-' + VERSI;
var ASET = [
  "./",
  "index.html",
  "manifest.json",
  "css/style.css",
  "assets/borobudur.svg",
  "assets/dieng.svg",
  "assets/jalan.svg",
  "assets/keraton.svg",
  "assets/mpv-gelap.svg",
  "assets/mpv.svg",
  "assets/pantai.svg",
  "assets/van.svg",
  "icons/apple-touch-icon.png",
  "icons/favicon-48.png",
  "icons/favicon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-192.png",
  "icons/maskable-512.png",
  "js/admin-konten.js",
  "js/admin-laporan.js",
  "js/admin-pesanan.js",
  "js/admin.js",
  "js/anim.js",
  "js/api.js",
  "js/app.js",
  "js/demo/gas-sim.js",
  "js/demo/server.js",
  "js/ekspor.js",
  "js/inti.js",
  "js/logika.js",
  "js/publik.js",
  "js/ui.js",
  "js/config.js"
];
/* Mode Demo hanya diunduh bila dipakai, jadi tidak wajib saat pemasangan. */
var OPSIONAL = /^js\/demo\//;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(NAMA).then(function (c) {
    var wajib = ASET.filter(function (a) { return !OPSIONAL.test(a); });
    return c.addAll(wajib.map(function (a) { return new Request(a, { cache: 'reload' }); }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('nua-aset-') === 0 && k !== NAMA; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* versi baru menunggu sampai pengguna menekan "Muat ulang" */
self.addEventListener('message', function (e) { if (e.data === 'ganti-versi') self.skipWaiting(); });

function simpan(req, res) {
  if (res && res.ok && res.type === 'basic') { var salinan = res.clone(); caches.open(NAMA).then(function (c) { return c.put(req, salinan); }).catch(function () { }); }
  return res;
}

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  var akar = new URL('./', self.location.href).pathname;
  if (url.pathname.indexOf(akar) !== 0) return;

  /* config.js: ambil terbaru bila daring, agar mengganti alamat server langsung berlaku */
  if (url.pathname === akar + 'js/config.js') {
    e.respondWith(fetch(req.url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return simpan(new Request(url.origin + url.pathname), r);
    }).catch(function () { return caches.match(url.origin + url.pathname, { cacheName: NAMA }).then(function (r) { return r || Response.error(); }); }));
    return;
  }

  if (req.mode === 'navigate') {
    e.respondWith(caches.match('index.html', { cacheName: NAMA }).then(function (r) {
      if (r && (url.pathname === akar || url.pathname === akar + 'index.html')) return r;
      return fetch(req).catch(function () { return r || Response.error(); });
    }));
    return;
  }

  e.respondWith(caches.match(req, { cacheName: NAMA }).then(function (r) {
    return r || fetch(req).then(function (res) { return simpan(req, res); });
  }));
});
