const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
global.window=global;require('../vendor.min.js');require('../meshopt-decoder.js');
const T=THREE,isMobile=false,save={q:2},camera=new T.PerspectiveCamera();camera.position.set(145,7,-145);
function parts(name){
 const j=JSON.parse(fs.readFileSync('models/'+name+'.parts.json')),b=Buffer.concat(j.parts.map(x=>fs.readFileSync('models/'+x.file)));
 assert.equal(b.length,j.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),j.sha256);return b;
}
function geometryOnly(b){
 const len=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+len)),bin=b.subarray(20+len);
 for(const m of g.materials||[]){delete m.normalTexture;delete m.occlusionTexture;delete m.emissiveTexture;if(m.pbrMetallicRoughness){delete m.pbrMetallicRoughness.baseColorTexture;delete m.pbrMetallicRoughness.metallicRoughnessTexture;}if(m.extensions)for(let e of Object.values(m.extensions))for(let k of Object.keys(e))if(k.endsWith('Texture'))delete e[k]}
 delete g.images;delete g.textures;delete g.samplers;
 const j=Buffer.from(JSON.stringify(g)),padded=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]),h=Buffer.from(b.subarray(0,20));h.writeUInt32LE(20+padded.length+bin.length,8);h.writeUInt32LE(padded.length,12);const out=Buffer.concat([h,padded,bin]);return out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength);
}
const pineBytes=parts('novara_pine_lods'),pineJson=JSON.parse(pineBytes.subarray(20,20+pineBytes.readUInt32LE(12))),loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const loadModelDX=async()=>loader.parseAsync(geometryOnly(pineBytes),'');
eval(fs.readFileSync('novaraVisuals.js','utf8')+'\n'+fs.readFileSync('eldoriya.js','utf8')+`
(async()=>{
 assert.equal(pineJson.images.length,4);assert(pineJson.materials[1].alphaMode==='MASK');assert.equal(pineJson.materials[0].normalTexture.index,1);
 v5Prepare(JSON.parse(fs.readFileSync('maps/NovaraCity.json')));
 const g=await loader.parseAsync(geometryOnly(parts('NovaraCity')),'');
 const rec=novaraVaryTrees(g.scene),plan=novaraPinePlan(rec);assert.equal(plan.existing.length,380);
 assert(plan.added.length>=100&&plan.added.length<=275);
 const ids=new Set(plan.all.map(p=>[p.x,p.y,p.z].join(',')));assert.equal(ids.size,plan.all.length);
 for(const p of plan.existing)assert(Math.abs(p.source.matrixWorld.elements[13]-p.y)<25);
 for(const p of plan.added){
  assert(!v5Road(p.x,p.z,p.y,3.5)&&!v5Water(p.x,p.z,p.y));
  assert(Math.abs(v5Ground(p.x,p.z)-p.y)<.02);
 }
 await novaraInstallPines(g.scene,rec);
 assert.equal(novaraPineForest.pines.length,plan.all.length);
 for(const p of plan.added){const c=v5ObstacleCells.get(v5Cell(p.x,p.z));assert(c.some(b=>b[0]===p.x&&b[1]===p.z))}
 for(const p of plan.existing)assert(!p.source.parent);
 const levels=novaraPineForest.meshes,counts=levels.map(ms=>ms.slice(0,2).reduce((n,m)=>n+m.geometry.index.count/3,0));
 assert(counts[0]>counts[1]&&counts[1]>counts[2]&&counts[2]<2000);assert(novaraPineForest.far.size>10);
 for(const q of [0,1,2]){
  camera.position.set(172,6,-56);novaraPineStep(camera,q);
  const totals=levels.map(ms=>ms.reduce((n,m)=>n+m.count,0)/2);
  assert.equal(totals.reduce((a,b)=>a+b,0),plan.all.length);
  for(const ms of levels){for(let i=0;i<ms.length;i+=2){assert.equal(ms[i].count,ms[i+1].count);assert(ms[i].frustumCulled);}}
  console.log('QUALITY',q,'LOD trees',totals,'triangle budget before camera culling',totals.reduce((n,t,i)=>n+t*counts[i],0));
 }
 console.log('PASS',plan.existing.length,'source trees replaced,',plan.added.length,'new grounded trees + registered trunk colliders; PBR LOD triangles',counts);
 const s={vertexShader:'#include <common>\\n#include <begin_vertex>',fragmentShader:'#include <common>\\n#include <map_fragment>'};
 levels[0][1].material.onBeforeCompile(s);assert(s.vertexShader.includes('npCrown'));assert(s.fragmentShader.includes('frost'));
 if(process.env.NOVARA_TREE_POINTS)fs.writeFileSync(process.env.NOVARA_TREE_POINTS,JSON.stringify(plan.all.map(({x,y,z,height,width,angle,seed,source})=>({x,y,z,height,width,angle,seed,replaced:!!source}))));
})().catch(e=>{console.error(e);process.exitCode=1});
`)
