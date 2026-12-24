// Çevrimdışı çalışma. SURUM satırını tools/surum.py yazar, elle değiştirme.
const SURUM = '1be22559d1';
const KOD = 'sy-kod-' + SURUM, VARLIK = 'sy-varlik', OZET = '__ozet';
// Cihazda diğer kalite sürümü yoksa yerine geçebilecek dosya
const YEDEK = { 'geo/iss.json': 'geo/iss_lo.json', 'geo/iss_lo.json': 'geo/iss.json', 'geo/gateway.json': 'geo/gateway_lo.json', 'geo/gateway_lo.json': 'geo/gateway.json', 'tex/earth_cloud.jpg': 'tex/earth_cloud_lo.jpg', 'tex/earth_cloud_lo.jpg': 'tex/earth_cloud.jpg' };
const kok = new URL('./', self.location).href;

self.addEventListener('install', e => e.waitUntil((async () => {
  const l = await (await fetch('dosyalar.json', { cache: 'reload' })).json(); const c = await caches.open(KOD);
  await c.addAll([kok, 'dosyalar.json', ...Object.keys(l.kod)].map(u => new Request(u, { cache: 'reload' }))); await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('sy-kod-') && k !== KOD) await caches.delete(k);
  // içeriği değişen dokuları ve modelleri at, kalanı koru
  const v = await caches.open(VARLIK), r = await (await caches.open(KOD)).match(kok + 'dosyalar.json'); const yeni = (await r.json()).varlik, eski = await v.match(kok + OZET).then(x => x ? x.json() : {});
  for (const p in eski) if (!yeni[p] || yeni[p][1] !== eski[p][1]) await v.delete(kok + p);
  await v.put(kok + OZET, new Response(JSON.stringify(yeni))); await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const q = e.request, u = q.url.split(/[?#]/)[0]; if (q.method !== 'GET' || !u.startsWith(kok)) return; const p = u.slice(kok.length);
  if (p === 'sw.js') return;
  if (p.startsWith('assets/')) return e.respondWith((async () => {
    const c = await caches.open(VARLIK), h = await c.match(u); if (h) return h;
    try { const r = await fetch(q); if (r.status === 200) c.put(u, r.clone()).catch(() => { }); return r; }
    catch (x) { const y = YEDEK[p.slice(7)], b = y && await c.match(kok + 'assets/' + y); if (b) return b; throw x; }
  })());
  e.respondWith((async () => { const c = await caches.open(KOD); return await c.match(q.mode === 'navigate' ? kok : u) || fetch(q); })());
});
