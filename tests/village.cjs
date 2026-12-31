'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8'),push=fs.readFileSync('PUSH.bat','utf8');
for(const name of ['street','rock_terrain','grass_chunks','village']){
 const path='models/'+name+'.glb',file=fs.readFileSync(path);
 assert.equal(file.toString('ascii',0,4),'glTF');assert.equal(file.readUInt32LE(8),file.length);
 const json=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
 assert(json.meshes.length>0&&json.images.every(i=>i.bufferView!=null));
 if(name==='village')assert(!json.nodes.some(n=>/skybox/i.test(n.name)));
 assert(sw.includes(path)&&push.includes(path));
}
assert(!html.includes('__VILLAGE__'));assert(html.includes('await buildVillage()'));
const M={cityStart:true};
const road=eval(fs.readFileSync('village.js','utf8')+';onVillageRoute');
assert(road(-495,-2520)&&road(-640,-2520)&&!road(-810,-2520));
M.cityStart=false;assert(!road(-495,-2520));
console.log('PASS four GLBs, city selection, build and publish lists');
