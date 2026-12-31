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
const wetUniforms={};
eval(fs.readFileSync('autumn.js','utf8')+`
  for(const key of ["road","normal","rough"]) mapsDX[key]=new T.Texture();
  const m=asphaltDX(),shader={uniforms:{},...T.ShaderLib.standard};
  m.onBeforeCompile(shader);
  assert.equal(m.roughness,.45);assert.equal(m.metalness,.15);assert.equal(m.envMapIntensity,1.05);
  assert(shader.fragmentShader.includes('texture2D(dxMirror'));
  assert(shader.fragmentShader.includes('gl_FragColor.a=.42'));
  assert(shader.vertexShader.includes('dxPos.xz'));
`);
console.log('PASS local textures, models and reflective asphalt shader');
