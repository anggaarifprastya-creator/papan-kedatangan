// Papan Kedatangan - Service Worker auto-update
// Ganti CACHE ini tiap update index.html, misal v-8des2026 -> v-9des2026
const CACHE = 'papan-kedatangan-v-8des2026';
const FILES = ['./', './index.html', './manifest.json',
  './Inter-Regular.ttf', './Inter-Medium.ttf', './Inter-SemiBold.ttf', './Inter-Bold.ttf', './Inter-ExtraBold.ttf',
  './PlusJakartaSans-Regular.ttf', './PlusJakartaSans-Medium.ttf', './PlusJakartaSans-SemiBold.ttf', './PlusJakartaSans-Bold.ttf', './PlusJakartaSans-ExtraBold.ttf'];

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
  // Halaman utama: network-first, biar kalau online langsung dapat yang baru, kalau offline baru pakai cache
  if (req.mode === 'navigate' || (req.method === 'GET' && req.url.includes('index.html'))) {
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
