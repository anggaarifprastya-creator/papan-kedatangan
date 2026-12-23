// Papan Kedatangan - Service Worker
// Ganti CACHE tiap rilis, misal fix1 -> fix2
const CACHE = 'papan-kedatangan-v-20des2026-fix113-2';
const CORE = ['./', './index.html', './manifest.json'];
const ASSETS = [
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './PlusJakartaSans-Regular.ttf',
  './PlusJakartaSans-Bold.ttf',
  './Inter-Regular.ttf',
  './Inter-Medium.ttf',
  './Inter-SemiBold.ttf',
  './Inter-Bold.ttf',
  './Inter-ExtraBold.ttf'
];
const NAV_TIMEOUT = 2500;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(CORE).then(() =>
        Promise.all(ASSETS.map((u) => c.add(u).catch(() => {})))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

function cacheable(res) {
  return !!res && res.status === 200 && res.type === 'basic';
}

function putCache(req, res) {
  if (!cacheable(res)) return Promise.resolve();
  const copy = res.clone();
  return caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
}

function fetchAndCache(req) {
  return fetch(req).then((res) => putCache(req, res).then(() => res));
}

function networkFirst(e, fallbackUrl) {
  const req = e.request;
  const net = fetch(req).then((res) => {
    if (!cacheable(res)) return res;
    const copies = [res.clone()];
    if (fallbackUrl === './index.html') copies.push(res.clone(), res.clone());
    return caches.open(CACHE).then((c) => {
      const puts = [c.put(req, copies[0])];
      if (fallbackUrl === './index.html') {
        puts.push(c.put('./', copies[1]), c.put('./index.html', copies[2]));
      }
      return Promise.all(puts).catch(() => {});
    }).then(() => res);
  });
  e.waitUntil(net.catch(() => {}));
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NAV_TIMEOUT));
  const fallback = () => caches.match(req, { ignoreSearch: true })
    .then((cached) => cached || caches.match(fallbackUrl));
  return Promise.race([net, timeout]).then((res) => {
    if (res && res.ok) return res;
    return fallback().then((cached) => cached || res || net);
  }).catch(() =>
    fallback().then((cached) => {
      if (cached) return cached;
      throw new Error('offline');
    })
  );
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('sby-time')) return;
  if (req.headers.has('range')) return;

  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname.endsWith('/')) {
    e.respondWith(networkFirst(e, './index.html'));
    return;
  }

  if (url.pathname.endsWith('/manifest.json')) {
    e.respondWith(networkFirst(e, './manifest.json'));
    return;
  }

  e.respondWith(
    caches.match(req).then((cached) => {
      const net = fetchAndCache(req);
      e.waitUntil(net.catch(() => {}));
      return cached || net;
    })
  );
});
