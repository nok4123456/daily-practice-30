'use strict';
const ROOT = new URL(self.registration.scope);
const PREFIX = 'daily-practice-30:' + ROOT.pathname + ':';
const VERSION = 'v1';
const CACHE = PREFIX + VERSION;
const PAGE = new URL('index.html', ROOT).href;
const ASSETS = [
  'index.html', 'manifest.webmanifest',
  'icons/app-192.png', 'icons/app-512.png',
  'icons/maskable-512.png', 'icons/apple-touch-icon.png'
].map(path => new URL(path, ROOT).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const stale = names.filter(name => name.startsWith(PREFIX) && name !== CACHE);
    await Promise.all(stale.map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function openCourse() {
  const cache = await caches.open(CACHE);
  const signal = new AbortController();
  const limit = setTimeout(() => signal.abort(), 3500);
  try {
    const response = await fetch(PAGE, {cache:'no-cache', signal:signal.signal});
    if (response.ok && !response.redirected && response.headers.get('content-type')?.includes('text/html')) {
      // Only replace the previous course once the complete HTML has arrived.
      await response.clone().arrayBuffer();
      clearTimeout(limit);
      try { await cache.put(PAGE, response.clone()); } catch { /* Cache storage may be full. */ }
      return response;
    }
    return (await cache.match(PAGE)) || response;
  } catch {
    return (await cache.match(PAGE)) || new Response('請重新連線，載入一次每日練習簿。', {
      status:503, headers:{'Content-Type':'text/plain; charset=utf-8'}
    });
  } finally {
    clearTimeout(limit);
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== ROOT.origin) return;
  const resource = url.origin + url.pathname;
  if (request.mode === 'navigate' && (resource === ROOT.href || resource === PAGE)) {
    event.respondWith(openCourse());
  } else if (ASSETS.includes(resource)) {
    event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(resource)) || fetch(request)));
  }
});
