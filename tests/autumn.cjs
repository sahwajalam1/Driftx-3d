const fs=require('node:fs'),assert=require('node:assert/strict');
global.window=global;
require('../vendor.min.js');
const T=THREE;
const html=fs.readFileSync('index.html','utf8');
for (const [name,ext] of [['asphalt_color','jpg'],['asphalt_normal','jpg'],['asphalt_roughness','jpg'],['carbon_color','jpg'],['carbon_normal','jpg'],['carbon_roughness','jpg'],['autumn_leaf','png']]){
  const path='textures/'+name+'.'+ext;
  assert(html.includes('./'+path));assert(fs.readFileSync('sw.js','utf8').includes(path));
  const data=fs.readFileSync(path);
  assert.equal(data[0],ext==='jpg'?255:137);
}
for(const model of ['autumn_tree','fence','bmw_m4','Hongcity']){
 const data=fs.readFileSync('models/'+model+'.glb');
 assert.equal(data.readUInt32LE(8),data.length);
 assert.equal(data.toString('ascii',0,4),'glTF');
}
const wetUniforms={dxWater:{value:0}};
for(const isMobile of [true,false]){
 eval(fs.readFileSync('autumn.js','utf8')+`
  for(const key of ["road","normal","rough"]) mapsDX[key]=new T.Texture();
  const m=asphaltDX();
  assert.equal(m.roughness,.72);assert.equal(m.metalness,.1);assert.equal(m.envMapIntensity,.8);
  assert.equal(m.normalMap,isMobile?null:mapsDX.normal);
  const shader={uniforms:{},...T.ShaderLib.standard};
  m.onBeforeCompile(shader);
  assert(shader.fragmentShader.includes('roughnessFactor=mix(.72,.22,dxPatch)'));
  assert(shader.vertexShader.includes('dxAsphalt='));
  assert(!m.transparent&&m.isMeshStandardMaterial);
 `);
}
console.log('PASS local textures, models and lightweight asphalt');
