const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
global.window=global;require('../vendor.min.js');require('../meshopt-decoder.js');
const T=THREE,isMobile=false,save={q:2},camera=new T.PerspectiveCamera(),world=new T.Group();
camera.position.set(145,7,-145);
const dxBoot={lite:false},renderer={capabilities:{maxTextureSize:4096,getMaxAnisotropy:()=>8}},car={position:camera.position};
function bytes(name){
 const f='models/'+name+'.glb';if(fs.existsSync(f))return fs.readFileSync(f);
 const m=JSON.parse(fs.readFileSync('models/'+name+'.parts.json'));assert(m.format==='glb-parts-v1');
 const b=Buffer.concat(m.parts.map(p=>{const a=fs.readFileSync('models/'+p.file);assert.equal(a.length,p.bytes);return a}));
 assert.equal(b.length,m.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),m.sha256);return b;
}
function geometryOnly(b){const l=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+l)),bin=b.subarray(20+l);
 for(let m of g.materials||[]){delete m.normalTexture;delete m.occlusionTexture;delete m.emissiveTexture;for(let k of ['baseColorTexture','metallicRoughnessTexture'])delete m.pbrMetallicRoughness?.[k];if(m.extensions)for(let e of Object.values(m.extensions))for(let k of Object.keys(e))if(k.endsWith('Texture'))delete e[k]}
 delete g.images;delete g.textures;delete g.samplers;const a=Buffer.from(JSON.stringify(g)),p=Buffer.concat([a,Buffer.alloc((4-a.length%4)%4,32)]),h=Buffer.from(b.subarray(0,20));h.writeUInt32LE(20+p.length+bin.length,8);h.writeUInt32LE(p.length,12);b=Buffer.concat([h,p,bin]);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);}
const loadModelDX=async url=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(geometryOnly(bytes(url.split('/').pop().replace('.glb',''))),'');
eval(fs.readFileSync('novaraVisuals.js','utf8')+'\n'+fs.readFileSync('eldoriya.js','utf8')+`
(async()=>{
 const data=JSON.parse(fs.readFileSync('maps/NovaraCity.json'));v5Prepare(data);
 const root=(await loadModelDX('./models/NovaraCity.glb')).scene,maps={soil:new T.Texture(),stone:new T.Texture(),snow:new T.Texture()};
 const rec=novaraVaryTrees(root),fix=novaraGroundTrees(rec);assert(fix.fixed>70&&fix.maxGap>1);
 for(const r of rec)assert(r.anchor.y<=v5Ground(r.anchor.x,r.anchor.z)-.08);
 novaraApplyMaterials(root,maps);const structure=novaraGroundStructures(root,maps);assert(structure.pillarVertices>100&&structure.foundationTris>1000);
 console.log('PASS embedded tree roots, support footings and continuous shoulders');
 await novaraLandmarks(root,rec,maps);
 const landscape=root.children.filter(o=>o.name==='NovaraCity continuous skyline ground'||o.name.startsWith('Novara grounded mountain apron'));
 assert.equal(landscape.length,4);
 for(const obj of landscape){
  const a=obj.geometry.attributes.position.array;assert(a.every(Number.isFinite));
  for(let i=0;i<a.length;i+=3)assert(Math.max(Math.abs(a[i]),Math.abs(a[i+2]))>=256.98,'Scenic support entered playable world');
 }
 console.log('PASS continuous skyline terrain and all three mountain base aprons, outside original play area');
 await novaraInstallPines(root,rec);
 const broad=rec.filter(r=>!r.group.parent);assert.equal(broad.length,519);
 assert.equal(novaraPineForest.pines.filter(p=>p.source).length,380);
 await novaraGroundCover(root);
 const barriers=novaraCrashBarriers(root,maps);assert(barriers.length>2500&&barriers.some(r=>r.style==='steel')&&barriers.some(r=>r.style==='concrete'));
 for(const b of barriers){
  assert(!v5Road(b.c[0],b.c[2],b.c[1],.65),'barrier on drivable road');
  assert(v5ObstacleCells.get(v5Cell(b.c[0],b.c[2])).some(a=>a[0]===b.c[0]&&a[1]===b.c[2]&&a[6]===b.yaw));
 }
 const sig=novaraInstallTrafficSignals(root);assert.equal(sig.intersections.length,16);assert.equal(sig.poles.length,64);
 for(const p of sig.poles)assert(!v5Road(p.x,p.z,p.y,1));
 for(let i=0;i<48;i++)for(let phase=0;phase<3;phase++)assert(!(novaraSignalColor(0,phase,i)===2&&novaraSignalColor(1,phase,i)===2));
 const kit=await novaraInstallScenicKit(root);assert(kit,'no safe scenic kit location');
 assert.equal(kit.panels.length,5);for(const p of [...kit.panels,kit.chest]){assert(p.x>32&&p.z<-33);assert(!v5Road(p.x,p.z,p.y,1.7));assert(!v5Water(p.x,p.z,p.y));}
 console.log('PASS',barriers.length,'grounded, oriented modern crash-barrier segments;',sig.poles.length,'traffic signal heads;',kit.panels.length,'rustic non-city panels and chest');
 let roadChecks=0;for(const r of data.roads)for(const tri of r.tris){const v=tri.map(i=>r.verts[i]),p=[0,1,2].map(i=>(v[0][i]+v[1][i]+v[2][i])/3);assert(Math.abs(v5Road(p[0],p[2],p[1],.02).y-p[1])<.021);roadChecks++}
 console.log('PASS original',roadChecks,'road triangles after full environment upgrade');
 if(process.env.NOVARA_SCENE_PLAN){
  const broadleaf=rec.filter(r=>r.group.children.some(c=>c.material?.name?.startsWith('Sakura •')||c.material?.name?.startsWith('Maple •'))).map(r=>({x:r.anchor.x,y:r.anchor.y,z:r.anchor.z,size:r.size.toArray(),seed:r.group.userData.novaraTreeSeed,cherry:r.group.children.some(c=>c.material?.name?.startsWith('Sakura •'))}));
  const pines=novaraPineForest.pines.map(({x,y,z,height,width,angle,seed,source})=>({x,y,z,height,width,angle,seed,replaced:!!source}));
  fs.writeFileSync(process.env.NOVARA_SCENE_PLAN,JSON.stringify({barriers,signals:sig.poles,kit,pines,broadleaf}));
 }
})().catch(e=>{console.error(e);process.exitCode=1});
`)
