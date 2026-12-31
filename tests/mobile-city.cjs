global.window=global;
require('../vendor.min.js');
const assert=require('node:assert/strict'),T=THREE;window.DXMobile={touch:true};
const world=require('fs').readFileSync('world.js','utf8');
eval(world.slice(world.indexOf('const cityBatches='))+`
const g=new T.BufferGeometry(),indices=[],pos=[];
for(let i=0;i<150;i++){
 const x=i%2?1300:0;
 pos.push(x,0,0,x,0,2,x+2,0,0);
 indices.push(i*3,i*3+1,i*3+2);
}
g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
g.setIndex(indices);
const original=g.index;
prepareCityBatch(new T.Mesh(g));
for(const r of [480,360]){
 cityView(0,0,r);assert.equal(g.drawRange.count,225);assert.equal(g.index.array[0],0);
 cityView(1300,0,r);assert.equal(g.drawRange.count,225);assert.equal(g.index.array[0],3);
 cityView(700,0,r);assert.equal(g.drawRange.count,0);
 cityView(0,0,0);assert.equal(g.index,original);assert.deepEqual(Array.from(g.index.array),indices);
}
console.log('PASS mobile city distance filtering and full detail restore');
`);
