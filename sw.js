// Papan Kedatangan - Service Worker auto-update
// Ganti CACHE ini tiap update index.html, misal v-16des2026 -> v-17des2026
const CACHE = 'papan-kedatangan-v-17des2026-fix10';
const FILES = ['./', './index.html', './manifest.json'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES).catch(()=>{})));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.url.includes('sby-time')) {
    e.respondWith(fetch(req));
    return;
  }
  // Halaman utama + manifest: network-first, biar kalau online langsung dapat yang baru, kalau offline baru pakai cache
  if (req.mode === 'navigate' || (req.method === 'GET' && (req.url.includes('index.html') || req.url.includes('manifest.json')))) {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req).then((c) => c || caches.match('./index.html')))
    );
    return;
  }
  // File lain (font, manifest, dsb): cache-first, tapi tetap update cache di belakang
  e.respondWith(
    caches.match(req).then((cached) => {
      const net = fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      }).catch(()=>cached);
      return cached || net;
    })
  );
});
