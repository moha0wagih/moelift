const C='moelift-v10';
const CORE=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('moelift-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  const font=u.host==='fonts.googleapis.com'||u.host==='fonts.gstatic.com';
  if(u.origin!==location.origin&&!font)return;
  if(u.pathname.includes('/laila-bila-kalam/')||u.pathname.includes('/moeingo/')||u.pathname.includes('/kashta/')||u.pathname.includes('/ar-tag/')||u.pathname.includes('/alula/')||u.pathname.includes('/falcon-guards/')||u.pathname.includes('/feenrah/')||u.pathname.includes('/moeprop-hunt/')||u.pathname.includes('/moeprop-hunt-hd/')||u.pathname.includes('/hold-it/')||u.pathname.includes('/drop-it/')||u.pathname.includes('/wrong-key/')||u.pathname.includes('/let-me-in/')||u.pathname.includes('/dont-you-dare/')||u.pathname.includes('/10-seconds/'))return;
  e.respondWith(caches.open(C).then(async c=>{
    const key=r.mode==='navigate'?'./index.html':r;
    const hit=await c.match(key,{ignoreSearch:true});
    const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque'))c.put(key,res.clone());return res}).catch(()=>null);
    if(hit){e.waitUntil(net);return hit}
    return (await net)||new Response('',{status:504})
  }))});
