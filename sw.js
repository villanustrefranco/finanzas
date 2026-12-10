/* Finanzas: modo sin conexión.
   - La página (index.html) se pide siempre a internet primero; si no hay conexión se usa la última copia guardada.
   - El mapa (Leaflet), el manifest y los íconos se guardan la primera vez y se reusan.
   - Todo lo demás (Google Drive, Google, búsquedas de lugares) pasa directo, sin tocar. */
const CACHE = 'finanzas-v1';
const STATIC = /\/(manifest\.webmanifest|apple-touch-icon\.png|icon-\d+\.png)$/;
const LEAFLET = /^https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/leaflet\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.add(new Request('./', { cache: 'reload' }))).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // la página: internet primero, copia guardada si falla
  if (req.mode === 'navigate' && url.origin === location.origin){
    e.respondWith((async () => {
      try {
        const r = await fetch(req);
        if (r.ok){ const c = await caches.open(CACHE); await c.put('./', r.clone()); }
        return r;
      } catch(err){
        const c = await caches.open(CACHE);
        return (await c.match('./')) || Response.error();
      }
    })());
    return;
  }
  // archivos que no cambian: copia guardada primero
  if ((url.origin === location.origin && STATIC.test(url.pathname)) || LEAFLET.test(req.url)){
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === 'opaque') await c.put(req, r.clone());
      return r;
    })());
  }
});
