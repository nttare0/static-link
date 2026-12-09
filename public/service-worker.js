const CACHE_NAME = 'linknest-pwa-v5';
const SHELL = ['/', '/index.html', '/manifest.json'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const response = await fetch('/');
    if (!response.ok) throw new Error('Could not cache application shell');
    const html = await response.text();
    const assets = [...html.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css)(?:\?[^"']*)?)["']/g)]
      .map(match => new URL(match[1], self.location.origin))
      .filter(url => url.origin === self.location.origin && url.pathname.startsWith('/assets/'))
      .map(url => url.pathname + url.search);
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll([...SHELL, ...assets]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME && (key.startsWith('linknest-pwa-') || key.startsWith('staticlink-pwa-'))).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

// Cache the built app assets after their first successful load. External media remains online-only.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') await cache.put(request, response.clone());
      return response;
    } catch (error) {
      const cached = await cache.match(request) || (request.mode === 'navigate' ? await cache.match('/') : undefined);
      if (cached) return cached;
      throw error;
    }
  })());
});
