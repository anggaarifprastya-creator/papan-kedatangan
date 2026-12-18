// Papan Kedatangan - Service Worker auto-update
// Ganti CACHE ini tiap update index.html, misal v-8des2026 -> v-9des2026
const CACHE = 'papan-kedatangan-v-18des2026-fix23';
const FILES = ['./', './index.html', './manifest.json'];
const FONT_FILES = [
  './Inter-Regular.ttf',
  './Inter-Medium.ttf',
  './Inter-SemiBold.ttf',
  './Inter-Bold.ttf',
  './Inter-ExtraBold.ttf',
  './PlusJakartaSans-Regular.ttf',
  './PlusJakartaSans-Bold.ttf'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    await c.addAll(FILES).catch(()=>{});
    await Promise.allSettled(FONT_FILES.map((f) => c.add(f)));
  }));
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
  // Halaman utama: network-first maksimal 1 detik, lewat itu pakai cache
  // dan unduhan lanjut di belakang. Kalau isinya berubah, halaman reload sekali.
  if (req.mode === 'navigate' || (req.method === 'GET' && req.url.includes('index.html'))) {
    const started = Date.now();
    let servedCache = false;
    const network = fetch(req).then(async (res) => {
      if (res && res.ok) {
        const old = await caches.match(req) || await caches.match('./index.html');
        let changed = !old;
        if (old) {
          const oe = old.headers.get('etag');
          const ne = res.headers.get('etag');
          if (oe && ne) changed = oe !== ne;
          else {
            const pair = await Promise.all([old.clone().text(), res.clone().text()]);
            changed = pair[0] !== pair[1];
          }
        }
        const copy = res.clone();
        const c = await caches.open(CACHE);
        await c.put(req, copy);
        if (servedCache && changed && Date.now() - started < 8000) {
          await new Promise((r) => setTimeout(r, 1500));
          const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
          list.forEach((cl) => cl.postMessage({ type: 'sby-sw-fresh' }));
        }
      }
      return res;
    });
    e.waitUntil(network.catch(() => {}));
    e.respondWith((async () => {
      const cached = await caches.match(req) || await caches.match('./index.html');
      if (!cached) return network;
      const fresh = network.then((res) => (res && res.ok ? res : null)).catch(() => null);
      const res = await Promise.race([
        fresh,
        new Promise((r) => setTimeout(() => { servedCache = true; r(null); }, 1000))
      ]);
      return res || cached;
    })());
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
