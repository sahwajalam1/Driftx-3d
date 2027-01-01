const fs=require('node:fs'),assert=require('node:assert/strict');
global.window=global;require('../vendor.min.js');
const T=THREE,isMobile=false;
eval(fs.readFileSync('novaraVisuals.js','utf8')+'\n'+fs.readFileSync('eldoriya.js','utf8')+`
v5Prepare(JSON.parse(fs.readFileSync('maps/NovaraCity.json')));
const pts=novaraCoverPoints(v5Data);assert(pts.length>6000&&pts.length<11000);
assert.equal(JSON.stringify(pts),JSON.stringify(novaraCoverPoints(v5Data)));
const keys=new Set(),kind=[0,0,0,0];
for(const p of pts){
 const k=Math.floor(p.x/.42)+':'+Math.floor(p.z/.42);
 assert(!keys.has(k));keys.add(k);kind[p.kind]++;
 assert(Math.abs(p.y-v5Ground(p.x,p.z))<.02);assert(!v5Water(p.x,p.z,p.y));
 assert(!v5Road(p.x,p.z,p.y,2.6));
 for(const [dx,dz] of [[.42,0],[-.42,0],[0,.42],[0,-.42]])assert(!v5Road(p.x+dx,p.z+dz,p.y,2.6));
}
assert(kind.every(n=>n>400));console.log('PASS',pts.length,'unique grounded verge points, no collision triangles or lake center overlap; species distribution',kind);
const roots=new T.Group();
for(const name of ['Pine • sunlit needles','Pine • deep needles','Grass blade • 2','Tree • bark','Concrete • matte pedestrian','Torii • vermilion lacquer']){
 const m=new T.MeshStandardMaterial({name,color:0xffffff});roots.add(new T.Mesh(new T.BoxGeometry(),m));
}
novaraApplyMaterials(roots,{soil:new T.Texture(),stone:new T.Texture(),snow:new T.Texture()});
for(const o of roots.children){assert(o.material.color.r<.5&&o.material.color.g<.5&&o.material.color.b<.5,o.material.name+' kept white base');}
const a=v5WaveNormal(0),b=v5WaveNormal(2.1);assert.equal(a.image.width,256);assert.equal(a.image.height,256);assert.notDeepEqual(a.image.data,b.image.data);
for(let i=0;i<a.image.data.length;i+=4){assert(a.image.data[i]>95&&a.image.data[i]<160);assert(a.image.data[i+1]>95&&a.image.data[i+1]<160);assert(a.image.data[i+2]>=250)}
console.log('PASS natural non-white material bases, 256² low-amplitude spectral ripple normal maps');
if(process.env.NOVARA_RENDER_POINTS)fs.writeFileSync(process.env.NOVARA_RENDER_POINTS,JSON.stringify(pts));
`)
