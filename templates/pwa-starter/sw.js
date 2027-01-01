'use strict';
// Release: bump VERSION and index.html meta together whenever public files change.
const VERSION = '1.0.0';
const FILES = ['./', 'app.js', 'style.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const BASE = new URL(self.registration.scope);
const PREFIX = 'static-pwa:' + BASE.pathname + ':';
const CACHE = PREFIX + VERSION;
const urls = FILES.map(path => new URL(path, BASE).href);
const index = urls[0];

async function report(text) {
  try {
    for (const client of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) {
      client.postMessage({ type: 'PROGRESS', text });
    }
  } catch {}
}
async function retrieve(url, i) {
  const r = await fetch(url, { cache: 'no-store', credentials: 'same-origin', redirect: 'error' });
  if (!r.ok || (r.url && r.url !== url)) throw new Error('取得失敗: ' + FILES[i] + ' (' + r.status + ')');
  if (i === 0) {
    if (!(await r.clone().text()).includes('name="pwa-version" content="' + VERSION + '"')) throw new Error('アプリの版またはHTMLが不正です');
  } else if ((r.headers.get('content-type') || '').includes('text/html')) throw new Error('教材の代わりにHTMLが返されました: ' + FILES[i]);
  return r;
}
async function populate({ repair = false } = {}) {
  const cache = await caches.open(CACHE);
  try {
    // Fetch and validate every response before changing an existing cache.
    const responses = [];
    for (let i = 0; i < urls.length; i++) {
      await report('取得中 ' + (i + 1) + '/' + urls.length);
      responses.push(await retrieve(urls[i], i));
    }
    for (let i = 0; i < urls.length; i++) await cache.put(urls[i], responses[i]);
    await report('保存完了 ' + urls.length + '/' + urls.length);
  } catch (e) {
    if (!repair) await caches.delete(CACHE);
    await report('保存に失敗：' + e.message);
    throw e;
  }
}
self.addEventListener('install', event => event.waitUntil(populate()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== BASE.origin) return;
  const key = req.mode === 'navigate' && (url.pathname === BASE.pathname || url.pathname === new URL('index.html', BASE).pathname) ? index : urls.includes(url.href) ? url.href : null;
  if (key) event.respondWith((async () => (await (await caches.open(CACHE)).match(key)) || fetch(req))());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'STATUS') event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const count = (await Promise.all(urls.map(url => cache.match(url)))).filter(Boolean).length;
    event.ports[0]?.postMessage({ version: VERSION, count, total: urls.length, ready: count === urls.length });
  })());
  if (event.data?.type === 'APPLY_UPDATE') event.waitUntil(self.skipWaiting());
  if (event.data?.type === 'REPAIR') event.waitUntil((async () => {
    try { await populate({ repair: true }); event.ports[0]?.postMessage({ ok: true }); }
    catch (e) { event.ports[0]?.postMessage({ ok: false, error: e.message }); }
  })());
});
