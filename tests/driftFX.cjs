global.window=global;
require('../vendor.min.js');
const fs=require('node:fs'),assert=require('node:assert/strict'),T=THREE;
const ctrl=new Function(fs.readFileSync('driftControl.js','utf8')+';return driftControl')();
for(const isMobile of [true,false]){
  window.DXMobile={isMobile};
  const world=new T.Group(),car=new T.Group(),jet=new T.Mesh();
  jet.userData.flame=true;car.add(jet);
  let fx;
  const ctx={T,world,car,red:new T.MeshBasicMaterial(),white:new T.MeshBasicMaterial(),fx:()=>({smoke:true}),ground:()=>0};
  new Function('DXGfx',fs.readFileSync('driftFX.js','utf8'))({use:f=>fx=f({ctx})});
  fx.carBuilt();fx.reset();
  const [cloud,marks]=world.children;
  const s={x:0,z:0,v:0,yaw:0,heading:0,tyreSurface:0,engine:{gear:1,rpm:2400}};
  const dt=1/60;
  ctrl.reset(s);
  ctrl.input(dt,s,0,true,true,false,1,false);assert(!s.burnout);
  assert(!ctrl.input(dt,s,18,true,true,false,1,false));
  for(let t=0;t<790;t++){
    ctrl.input(dt,s,0,true,false,true,1,false);
    s.yaw+=dt*ctrl.pivot(dt,s,1,s.yaw);
    s.x+=ctrl.dx;s.z+=ctrl.dz;
    fx.update(dt,s);
    assert(Math.hypot(s.x,s.z)<3.1);
    assert(cloud.count<=(isMobile?120:250));
  }
  assert(s.yaw>10*Math.PI);assert.equal(marks.geometry.drawRange.count,1500);
  assert.equal(cloud.instanceMatrix.count,isMobile?120:250);
  for(const o of [cloud,marks])assert(!o.material.depthWrite&&!o.castShadow&&!o.receiveShadow);
  ctrl.reset(s);for(let i=0;i<550;i++)fx.update(dt,s);
  assert.equal(marks.geometry.drawRange.count,0);assert.equal(cloud.count,0);
  for(const k of [1,2]){
    fx.reset();s.tyreSurface=k;s.v=26;
    for(let t=0;t<40;t++){s.z-=.5;fx.update(dt,s)}
    assert.equal(cloud.geometry.attributes.puffStyle.array[3],k);
    assert.equal(marks.geometry.drawRange.count,0);
  }
  s.boost=true;fx.update(dt,s);assert(jet.visible);
  for(let t=0;t<12;t++)fx.update(dt,s);
  assert(!jet.visible);s.engine.gear++;fx.update(dt,s);assert(!jet.visible);
  s.engine.rpm=6000;fx.update(dt,s);s.engine.gear++;fx.update(dt,s);assert(jet.visible);
}
console.log('PASS five donuts, bounded smoke and rubber, decay, snow, dirt, boost and RPM gates');
