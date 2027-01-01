const fs=require('node:fs'),assert=require('node:assert/strict');
global.window=global;require('../vendor.min.js');require('../meshopt-decoder.js');
const T=THREE,isMobile=false,world=new T.Group(),save={q:2},renderer={capabilities:{maxTextureSize:4096,getMaxAnisotropy:()=>8}},state={elevation:0,supportX:0,supportZ:0};
let x=0,z=0,yaw=0,v=0;const impact={},challenge={collide(){}},boxAt=(...a)=>a,resolveContact=()=>{};
eval(fs.readFileSync('novaraVisuals.js','utf8')+'\n'+fs.readFileSync('eldoriya.js','utf8')+`
const data=JSON.parse(fs.readFileSync('maps/NovaraCity.json'));
v5Prepare(data);
assert.equal(data.roads.length,31);assert.equal(data.terrain.length,3);assert.equal(Object.keys(data.spawns).length,5);
for(const [name,[a,h,b]] of Object.entries(data.spawns)){
 const road=v5Road(a,b,h,3);
 console.log('SPAWN',name,'marker',h,'road',road?.y,'ground',v5Ground(a,b));
 assert(road&&Math.abs(h-road.y)<2,'Missing spawn road '+name);
}
let checks=0;
for(const r of data.roads)for(const tri of r.tris){
 const v=tri.map(i=>r.verts[i]),p=[0,1,2].map(i=>(v[0][i]+v[1][i]+v[2][i])/3);
 assert(Math.abs(v5Road(p[0],p[2],p[1],.02).y-p[1])<.021);
 checks++;
}
console.log('PASS all',checks,'road tris including 100m Sky Drive');
const sky=data.spawns.Sky;assert(v5Height(sky[0],sky[2],sky[1],.5)>99);
assert(v5Height(sky[0],sky[2],0,.5)<10,'Ground must not snap up to sky road');
const manifest=JSON.parse(fs.readFileSync('models/NovaraCity.parts.json'));
const bytes=Buffer.concat(manifest.parts.map(p=>{const b=fs.readFileSync('models/'+p.file);assert.equal(b.length,p.bytes);return b;}));
assert.equal(bytes.length,manifest.bytes);assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),manifest.sha256);
assert.equal(bytes.readUInt32LE(8),bytes.length);
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'').then(g=>{
 let previous=0,boards=[],water=0,roads=[];
 g.scene.traverse(o=>{if(o.isMesh)previous++;
  if(/UMAR.*(?:Shop_sign|Vertical_shop)_[0-9]+/i.test(o.name))boards.push(o);
  if(o.isMesh&&o.material?.name?.startsWith('Water •'))water++;
  if(o.isMesh&&/Drive_surface/.test(o.parent.name))roads.push(o);
 });
 assert.equal(boards.length,74);assert.equal(boards.filter(o=>o.name.includes('Shop_sign')).length,37);
 assert.equal(boards.filter(o=>o.name.includes('Vertical_shop')).length,37);assert.equal(water,4);assert.equal(roads.length,31);
 console.log('PASS all 74 existing UMAR boards, 4 water surfaces and 31 visible roads');
 g.scene.updateMatrixWorld(true);
 let checked=0,missing=0,maxError=0;
 for(const o of roads){
  const geo=o.geometry,p=geo.attributes.position,index=geo.index;
  for(let j=0;j+2<index.count;j+=3){
   const a=new T.Vector3().fromBufferAttribute(p,index.getX(j)).applyMatrix4(o.matrixWorld);
   const b=new T.Vector3().fromBufferAttribute(p,index.getX(j+1)).applyMatrix4(o.matrixWorld),c=new T.Vector3().fromBufferAttribute(p,index.getX(j+2)).applyMatrix4(o.matrixWorld);
   const q=a.add(b).add(c).multiplyScalar(1/3),r=v5Road(q.x,q.z,q.y,.12);
   if(!r)missing++;else maxError=Math.max(maxError,Math.abs(r.y-q.y));checked++;
  }
 }
 assert(missing<checked*.015,'Visible collision mismatches '+missing+' / '+checked);
 assert(maxError<.12);
 console.log('PASS',checked,'actual visible road triangle samples vs original collision; max vertical deviation',maxError.toFixed(4),'m, edge exceptions',missing);
 const trees=novaraVaryTrees(g.scene),signatures=new Set(trees.map(r=>r.parameters.join(',')));
 assert(trees.length>500&&signatures.size===trees.length);
 for(const r of trees){const b=new T.Box3().setFromObject(r.group);assert(Math.abs(b.min.y-r.box.min.y)<.04);}
 console.log('PASS',trees.length,'unique tree shape/rotation/lean transforms; original grounding preserved');
 let samples=0;
 for(const road of data.roads.filter(r=>r.type==='asphalt'))for(const lane of [.2,.25,.75,.8]){
   const path=v5TrafficPath(road,lane);assert(path.getLength()>0);
   for(let i=1;i<=100;i++){const p=path.getPointAt(i/101),roadHit=v5Road(p.x,p.z,p.y,.25);assert(roadHit,'traffic off road '+road.name+' '+i);samples++;}
 }
 console.log('PASS',samples,'traffic lane samples following the visible road triangles');
 g.scene.traverse(o=>{if(o.isMesh&&o.material?.name?.startsWith('Water •'))o.material=v5WaterMaterial(o.material)});
 v5MakePlanarWater(g.scene);assert.equal(v5PlanarWaters.length,4);
 for(const w of v5PlanarWaters){assert(w.mesh.isWater);assert(w.mesh.material.uniforms.tReflectionMap.value.isTexture);assert(w.mesh.material.uniforms.tRefractionMap.value.isTexture);}
 novaraExistingLamps(g.scene);assert.equal(v5LampPositions.length,48);
 console.log('PASS',v5PlanarWaters.length,'real planar-refraction meshes and',v5LampPositions.length,'original highway lamps (no duplicates)');
 const bounds=new T.Box3().setFromObject(g.scene);
 assert(bounds.min.x<=-259.9&&bounds.max.x>=260);assert(bounds.max.y>100);
 v5BatchInstances(g.scene);v5BatchStatic(g.scene);
 let after=0,instances=0;g.scene.traverse(o=>{if(o.isMesh)after++;if(o.isInstancedMesh)instances+=o.count});
 assert(after<previous&&instances>0);
 console.log('PASS GLTFLoader parsed real V5 map bounds',bounds.min.toArray(),bounds.max.toArray(),'draw meshes',previous,'→',after,'instances',instances);
}).catch(e=>{console.error(e);process.exitCode=1});
`)
