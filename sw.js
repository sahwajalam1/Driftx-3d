// Install after the first garage render to reuse the browser's HTTP cache.
const prefix='driftx:'+self.registration.scope+':',cacheName=prefix+'maha-58c97bba482e5964';
const files=['models/novara_pine_lods.part00.glb','models/novara_pine_lods.part01.glb','models/novara_pine_lods.part02.glb','models/novara_pine_lods.parts.json','models/novara_fence_chest.part00.glb','models/novara_fence_chest.part01.glb','models/novara_fence_chest.part02.glb','models/novara_fence_chest.part03.glb','models/novara_fence_chest.parts.json','models/hero_mountain.part00.glb', 'models/hero_mountain.part01.glb', 'models/hero_mountain.part02.glb', 'models/hero_mountain.part03.glb', 'models/hero_mountain.part04.glb', 'models/hero_mountain.part05.glb', 'models/hero_mountain.part06.glb', 'models/hero_mountain.parts.json','models/NovaraCity.part00.glb', 'models/NovaraCity.part01.glb', 'models/NovaraCity.part02.glb', 'models/NovaraCity.part03.glb', 'models/NovaraCity.part04.glb', 'models/NovaraCity.part05.glb', 'models/NovaraCity.parts.json', 'models/novara_cherry_variant.glb', 'models/novara_fuji.glb', 'models/novara_mountains.part00.glb', 'models/novara_mountains.part01.glb', 'models/novara_mountains.parts.json', 'models/novara_waterfall.part00.glb', 'models/novara_waterfall.part01.glb', 'models/novara_waterfall.part02.glb', 'models/novara_waterfall.parts.json', 'textures/novara_snow.jpg', 'textures/novara_soil.jpg', 'textures/novara_stone.jpg', 'maps/NovaraCity.json','models/village.glb','models/street.glb','models/grass_chunks.glb','models/rock_terrain.glb','models/Hongcity.glb','models/waterfall_mountain.glb','models/cherry_mountain.glb','models/mount_fuji.glb','models/frozen_lake.glb','models/snow_tree.glb','models/autumn_tree.glb','models/fence.glb','textures/asphalt_roughness.jpg','textures/asphalt_color.jpg','textures/autumn_leaf.png','textures/carbon_normal.jpg','textures/carbon_color.jpg','textures/asphalt_normal.jpg','textures/carbon_roughness.jpg','index.html','manifest.json','icon-192.png','icon-512.png','icon-maskable.png','models/bmw_m4.glb','models/tokyo.glb','hdri/sky.hdr','maps/9.json','maps/10.json','maps/11.json','draco/draco_decoder.wasm','draco/draco_wasm_wrapper.js','draco/draco_decoder.js','credits.html','THREE-LICENSE.txt','draco/LICENSE.txt','MESHOPT-LICENSE.md'];
const available=files.concat(['models/toyota_supra.glb','models/koenigsegg_jesko.glb']);
const urls=new Set(available.map(f=>new URL(f,self.registration.scope).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 const request=f=>new Request(new URL(f,self.registration.scope),{cache:'reload'});
 const decor=f=>/^models\/(?:village|street|rock_terrain|grass_chunks|waterfall_mountain|cherry_mountain|mount_fuji|frozen_lake|snow_tree|autumn_tree|fence)\.glb$/.test(f);
 const novara=f=>/^(?:models\/(?:NovaraCity|novara_|hero_mountain)|maps\/NovaraCity|textures\/novara_)/.test(f);
 await cache.addAll(files.filter(f=>!decor(f)&&!novara(f)).map(request));
 await Promise.allSettled(files.filter(decor).map(f=>cache.add(request(f))));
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
   event.respondWith(fetch(req).then(res=>res.ok?res:caches.match(path)).catch(()=>caches.match(path)));
 }else event.respondWith(caches.open(cacheName).then(async cache=>{
   const hit=await cache.match(path);
   if(hit)return hit;
   const res=await fetch(req);
   if(res.ok){try{await cache.put(path,res.clone())}catch{}}
   return res;
 }));
});
