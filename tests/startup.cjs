'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const mobile=fs.readFileSync('mobile.js','utf8');
for(const isMobile of [true,false]){
 const save={adapt:true};
 let resizes=0;
 const ctx=vm.createContext({isMobile,save,resize(){resizes++}});
 vm.runInContext(mobile,ctx);
 const sample=(n,fps)=>{while(n--)ctx.tunePhone(fps);return vm.runInContext('pressure',ctx)};
 if(!isMobile){
   assert.equal(sample(4,20),0);
   save.desktopAdapt=true;
 }
 assert.equal(sample(1,35),0);
 assert.equal(sample(1,35),1);
 assert.equal(sample(6,40),2);
 assert.equal(sample(8,60),2);
 assert.equal(sample(1,60),1);
 assert.equal(sample(9,60),0);
 assert.equal(resizes,4);
}
(async()=>{
 const scope='https://example.org/Driftx-3d/',events={},stored=new Set();
 const cache={
   async add(r){assert(fs.existsSync(r.url.slice(scope.length)),r.url);stored.add(r.url)},
   async addAll(rs){await Promise.all(rs.map(r=>cache.add(r)))},
   async match(path){if(stored.has(path))return path}
 };
 const self={registration:{scope},addEventListener:(k,f)=>events[k]=f,skipWaiting(){}};
 vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{self,Request,Response,URL,caches:{open:async()=>cache},fetch:async()=>{throw Error('offline')}});
 await new Promise(resolve=>events.install({waitUntil:resolve}));
 for(const name of ['koenigsegg_jesko','toyota_supra','bmw_m4']){
   assert(stored.has(scope+'models/'+name+'.glb'));
 }
 for(const url of [scope,scope+'index.html?mode=1']){
   const result=await new Promise(resolve=>events.fetch({request:{method:'GET',mode:'navigate',url},respondWith:resolve}));
   assert.equal(result,scope+'index.html');
 }
 console.log('PASS desktop opt-in, mobile thresholds, offline garage and navigation');
})().catch(e=>{console.error(e);process.exitCode=1});
