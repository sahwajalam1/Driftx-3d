// Install after the first garage render to reuse the browser's HTTP cache.
const prefix='driftx:'+self.registration.scope+':',cacheName=prefix+'maha-a9667a091c3234db';
const files=['models/village.glb','models/street.glb','models/grass_chunks.glb','models/rock_terrain.glb','models/Hongcity.glb','models/waterfall_mountain.glb','models/cherry_mountain.glb','models/mount_fuji.glb','models/frozen_lake.glb','models/snow_tree.glb','models/autumn_tree.glb','models/fence.glb','textures/asphalt_roughness.jpg','textures/asphalt_color.jpg','textures/autumn_leaf.png','textures/carbon_normal.jpg','textures/carbon_color.jpg','textures/asphalt_normal.jpg','textures/carbon_roughness.jpg','index.html','manifest.json','icon-192.png','icon-512.png','icon-maskable.png','models/bmw_m4.glb','models/tokyo.glb','hdri/sky.hdr','maps/9.json','maps/10.json','maps/11.json','draco/draco_decoder.wasm','draco/draco_wasm_wrapper.js','draco/draco_decoder.js','credits.html','THREE-LICENSE.txt','draco/LICENSE.txt','MESHOPT-LICENSE.md'];
// The default car is loaded before the worker takes control on first launch.
files.push('models/koenigsegg_jesko.glb','models/toyota_supra.glb','SOCKET-LICENSE.txt');
const available=files;
const urls=new Set(available.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 const request=f=>new Request(new URL(f,self.registration.scope),{cache:'reload'});
 const decor=f=>f==="models/toyota_supra.glb"||/^models\/(?:village|street|rock_terrain|grass_chunks|waterfall_mountain|cherry_mountain|mount_fuji|frozen_lake|snow_tree|autumn_tree|fence)\.glb$/.test(f);
 await cache.addAll(files.filter(f=>!decor(f)).map(request));
 // Limit concurrent downloads of large optional landscapes.
 const queue=files.filter(decor);
 async function download(){
   while(queue.length){
     const file=queue.shift();
     try{await cache.add(request(file))}catch{console.warn('Offline scenery unavailable',file)}
   }
 }
 await Promise.all([download(),download()]);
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
 const path=(url.href===self.registration.scope||url.pathname.endsWith('/world-17.html'))?new URL('index.html',url).href:url.href;
 if(!urls.has(path))return;
 if(req.mode==='navigate'){
   event.respondWith((async()=>{
     let response;
     try{response=await fetch(req);if(response.ok)return response}catch{}
     const cache=await caches.open(cacheName);
     return (await cache.match(path))||response||Response.error();
   })());
 }else event.respondWith(caches.open(cacheName).then(async cache=>{
   const hit=await cache.match(path);
   if(hit)return hit;
   const res=await fetch(req);
   if(res.ok){try{await cache.put(path,res.clone())}catch{}}
   return res;
 }));
});
