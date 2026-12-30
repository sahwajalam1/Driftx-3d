// Install after the first garage render to reuse the browser's HTTP cache.
const prefix='driftx:'+self.registration.scope+':',cacheName=prefix+'2026-12-30-hongcity-rain-v8';
const files=['index.html','manifest.json','icon-192.png','icon-512.png','icon-maskable.png','models/bmw_m4.glb','models/Hongcity.glb','hdri/sky.hdr','maps/9.json','maps/10.json','maps/11.json','draco/draco_decoder.wasm','draco/draco_wasm_wrapper.js','draco/draco_decoder.js','credits.html','THREE-LICENSE.txt','draco/LICENSE.txt','MESHOPT-LICENSE.md'];
const urls=new Set(files.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(files);
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(req.mode==='navigate')url.search='';
 const path=(url.href===self.registration.scope||url.pathname.endsWith('/hongcity-14.html'))?new URL('index.html',url).href:url.href;
 if(!urls.has(path))return;
 if(req.mode==='navigate'){
   event.respondWith(fetch(req).then(res=>res.ok?res:caches.match(path)).catch(()=>caches.match(path)));
 }else event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(path))||fetch(req)));
});
