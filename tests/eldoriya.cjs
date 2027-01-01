const fs=require('node:fs'),assert=require('node:assert/strict');
const page=fs.readFileSync('eldoriya.html','utf8');
const server=fs.readFileSync('server.js','utf8');
const pattern=server.split('if(!/')[1].split('/.test(file)')[0];
const allowed=new RegExp(pattern);
for(const name of ['eldoriya.html','city_map.glb','car.glb','models/koenigsegg_jesko.glb','models/Hongcity.glb','textures/asphalt_color.jpg'])assert(allowed.test(name),name);
for(const path of ['secret.env','../city_map.glb','server.js','file.glb'])assert(!allowed.test(path));
for(const file of ['index.html','game.template.html'])assert(fs.readFileSync(file,'utf8').includes('>NovaraCity</button>'));
for(const part of page.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/g)){
 const check=require('node:child_process').spawnSync(process.execPath,['--input-type=module','--check'],{input:part[1],encoding:'utf8'});
 assert.equal(check.status,0,check.stderr);
}
assert(page.indexOf("'./car.glb'")<page.indexOf("'./models/koenigsegg_jesko.glb'"));
assert(page.indexOf("'./city_map.glb'")<page.indexOf("'./models/Hongcity.glb'"));
console.log('Eldoriya routes, entry points, scripts and model priority passed');