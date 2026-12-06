const cacheName='stillwater-assets-8';
const assets=['/','/app.js','/scene.js','/qr.js','/style.css','/lake.webp','/serif.woff2','/italic.woff2','/sans.woff2'];
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('stillwater-assets-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==location.origin||!assets.includes(url.pathname))return;
 event.respondWith(fetch(event.request).then(async response=>{if(response.ok){const cache=await caches.open(cacheName);await cache.put(url.pathname,response.clone())}return response}).catch(()=>caches.match(url.pathname)));
});
