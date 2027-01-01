const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
global.window=global;require('../vendor.min.js');require('../meshopt-decoder.js');
const T=THREE,isMobile=false,renderer={capabilities:{maxTextureSize:4096,getMaxAnisotropy:()=>8}};
function bytes(name){
 const path='models/'+name+'.glb',m='models/'+name+'.parts.json';
 if(fs.existsSync(path))return fs.readFileSync(path);
 const manifest=JSON.parse(fs.readFileSync(m)),b=Buffer.concat(manifest.parts.map(p=>{const x=fs.readFileSync('models/'+p.file);assert.equal(x.length,p.bytes);return x}));
 assert.equal(b.length,manifest.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),manifest.sha256);return b;
}
function geometryOnly(b){
 const len=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+len)),bin=b.subarray(20+len);
 // Node tests need no browser image decoder; original asset image bytes stay unchanged.
 for(const m of g.materials||[]){
  for(const k of ['normalTexture','occlusionTexture','emissiveTexture'])delete m[k];
  if(m.pbrMetallicRoughness){delete m.pbrMetallicRoughness.baseColorTexture;delete m.pbrMetallicRoughness.metallicRoughnessTexture}
  if(m.extensions)for(const ext of Object.values(m.extensions))for(const k of Object.keys(ext))if(k.endsWith('Texture'))delete ext[k];
 }
 delete g.images;delete g.textures;delete g.samplers;
 const j=Buffer.from(JSON.stringify(g)),padded=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]),h=Buffer.from(b.subarray(0,20));
 h.writeUInt32LE(20+padded.length+bin.length,8);h.writeUInt32LE(padded.length,12);
 const out=Buffer.concat([h,padded,bin]);return out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength);
}
eval(fs.readFileSync('novaraVisuals.js','utf8')+`
(async()=>{
 const root=new T.Group();assert.equal(novaraAssets.length,4);assert.equal(new Set(novaraAssets.map(c=>c.file)).size,4);
 for(const c of novaraAssets){
  const b=bytes(c.file),gl=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(geometryOnly(b),'');
  const obj=novaraPlaceAsset(root,gl,c),box=new T.Box3().setFromObject(obj);
  assert(Math.abs(box.min.y-c.bottom)<.15);assert(box.min.x>260||box.max.x<-260||box.min.z>260||box.max.z<-260,c.file+' overlaps driving square');
  console.log('PASS',c.file,'one grounded landmark, outside driving square',box.min.toArray().map(x=>Math.round(x)),box.max.toArray().map(x=>Math.round(x)));
 }
 assert.equal(root.children.length,4);
 const hero=bytes('hero_mountain'),j=JSON.parse(hero.subarray(20,20+hero.readUInt32LE(12)));
 assert(j.images.length===3);assert(j.extensionsRequired.includes('EXT_meshopt_compression'));
 const shader={uniforms:{},vertexShader:'#include <common>\\n#include <worldpos_vertex>',fragmentShader:'#include <common>\\n#include <map_fragment>\\n#include <normal_fragment_maps>'};
 const mat=new T.MeshStandardMaterial();novaraMaterialDetail(mat,'alpine',{soil:new T.Texture(),stone:new T.Texture(),snow:new T.Texture()});mat.onBeforeCompile(shader);
 assert(shader.fragmentShader.includes('snowline'));assert(shader.fragmentShader.includes('dFdx'));assert(shader.vertexShader.includes('instanceMatrix'));
 console.log('PASS Hero Mountain PBR textures, photographic mountain shader and landscape placement');
})().catch(e=>{console.error(e);process.exitCode=1});
`)
