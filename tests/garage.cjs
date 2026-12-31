const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const sw=fs.readFileSync('sw.js','utf8');
const player=fs.readFileSync('player.js','utf8');
const modelPaths={jesko:'./models/koenigsegg_jesko.glb',supra:'./models/toyota_supra.glb'};
const window={},DXPlay={data:{map:15,vehicle:'jesko'}},drivetrains={jesko:{}};
eval(player.slice(player.indexOf('const fleet='),player.indexOf('function fleetMaterial'))+`
  assert.equal(activeCar.title,'Koenigsegg Jesko');
  assert(!selectVehicle.toString().includes('reload('));
  for(const vehicle of fleet)assert(fs.existsSync(vehicle.url));
`);
for(const name of ['toyota_supra','koenigsegg_jesko','bmw_m4','Hongcity','tokyo']){
 const path='models/'+name+'.glb',bytes=fs.readFileSync(path);
 assert.equal(bytes.toString('ascii',0,4),'glTF');
 assert.equal(bytes.readUInt32LE(8),bytes.length);
 assert(html.includes('./'+path)&&sw.includes(path));
}
assert(html.includes('name:"Tokyo",cityStart:true,tokyo:true'));
assert(html.includes('if(M.tokyo)return loadTokyo()'));
console.log('PASS garage selection, saved map, embedded loader paths and GLB lengths');
