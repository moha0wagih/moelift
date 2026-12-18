// آخر واحد · offline cache — Designed by Mohammed Wagih · v1.7
const C = 'lastone-v17';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite';
const CORE = ['./', './index.html', './game.js?v=170', './manifest.json', './icon-180.png', './icon-192.png', './icon-512.png',
  './vendor/three.module.min.js', './vendor/mqtt.min.js', './vendor/qrcode.js', './vendor/jsQR.js',
  './vendor/mediapipe/vision_bundle.mjs', './vendor/mediapipe/vision_wasm_internal.js', './vendor/mediapipe/vision_wasm_internal.wasm',
  './fonts/tajawal-arabic-500-normal.woff2', './fonts/tajawal-arabic-700-normal.woff2', './fonts/tajawal-arabic-800-normal.woff2',
  './fonts/tajawal-latin-500-normal.woff2', './fonts/tajawal-latin-700-normal.woff2', './fonts/tajawal-latin-800-normal.woff2'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(C).then(async (c) => {
    await c.addAll(CORE);
    try { const r = await fetch(MODEL, { mode: 'cors' }); if (r.ok) await c.put(MODEL, r); } catch (err) {}
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('lastone-') && k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const own = u.origin === location.origin && u.pathname.includes('/ar-tag/');
  if (!own && r.url !== MODEL) return;
  // page + game code: network first (so updates arrive), cache when offline
  const fresh = r.mode === 'navigate' || u.pathname.endsWith('/game.js') || u.pathname.endsWith('/index.html') || u.pathname.endsWith('/ar-tag/');
  e.respondWith(caches.open(C).then(async (c) => {
    if (fresh) {
      try {
        const res = await Promise.race([fetch(r), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 4000))]);
        if (res && res.ok) c.put(r.mode === 'navigate' ? './index.html' : r, res.clone());
        return res;
      } catch (err) {
        return (await c.match(r.mode === 'navigate' ? './index.html' : r, { ignoreSearch: true })) || new Response('', { status: 504 });
      }
    }
    const hit = await c.match(r, { ignoreSearch: u.origin === location.origin });
    if (hit) return hit;
    try { const res = await fetch(r); if (res && res.ok) c.put(r, res.clone()); return res; }
    catch (err) { return new Response('', { status: 504 }); }
  }));
});
