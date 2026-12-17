// Offline cache: the page network-first, everything else same-origin cache-first.
// Vite's file names change with every build, so install reads them from the build manifest:
// on a first visit the page loads its JS, CSS and font before this worker controls it,
// and cache-on-first-use alone would leave them out of the cache.
const CACHE = 'scopa-v20';
const SHELL = ['./', 'index.html', 'theme-boot.js', 'manifest.webmanifest', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'];

const builtFiles = () => fetch('asset-manifest.json', { cache: 'no-cache' }).then(r => r.json()).then(m =>
  [...new Set(Object.values(m).flatMap(e => [e.file, ...(e.css || []), ...(e.assets || [])]))]);

self.addEventListener('install', e => {
  e.waitUntil(builtFiles().then(files => caches.open(CACHE).then(c => c.addAll([...SHELL, ...files]))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // Network first for the page, revalidating past the HTTP cache, so updates show up; cache only when offline.
  if (e.request.mode === 'navigate') {
    // Only the app page is kept as the offline shell; other pages (privacy.html) must not replace it.
    const isShell = /\/(index\.html)?$/.test(url.pathname);
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (isShell) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('./', copy)); } return r; }).catch(() => caches.match('./')));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  })));
});
