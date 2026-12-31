'use strict';
const fs=require('fs'),assert=require('node:assert/strict');
global.window=global;require('../vendor.min.js');
const T=THREE;
const camera=new T.PerspectiveCamera(34,2,.1,500), max=Math.max, min=Math.min,pi=Math.PI,cos=Math.cos,sin=Math.sin,clamp=T.MathUtils.clamp;
let cam=0,angle=2.43,x=47,z=0,innerHeight=390;
const state={elevation:0,yaw:0},save={best:222},matchMedia=()=>({matches:false}),surfaceY=()=>0;
const elements={},$=id=>elements[id]??={hidden:false,width:760,height:390,getContext:()=>({drawImage(){}}),style:{setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}},classList:{add(){},remove(){}}};
const draw=dt=>assert.equal(dt,0),invalidate=()=>{},disc={lookAt(){}},tickLights=()=>{},updateGrid=dt=>assert.equal(dt,0);
let clock=200;const performance={now:()=>clock};
const api=eval(fs.readFileSync('cinema.js','utf8')+';({beginReveal,swoop,current:()=>reveal})');
for(const fps of [30,60,120]){
 for(cam=0;cam<3;cam++){
   api.beginReveal();let last=0;
   for(let i=1;i<=fps*1.2;i++){
      clock+=1000/fps;api.swoop(1/fps);
      if(i<fps*1.2)assert(api.current());
      assert(camera.fov>=last&&camera.fov<=60);last=camera.fov;
      if(i===fps*.6)assert(Math.abs(camera.fov-(cam===2?47:38.5))<1e-6);
   }
   if(api.current())api.swoop(1/fps);
   assert(!api.current());
   assert(camera.position.distanceTo(new T.Vector3(cam===0?47.43:47,[1.94,5.3,2.05][cam],[7.35,11,6.3][cam]))<.0001);
   assert.equal(camera.fov,cam===2?60:43);
 }
}
console.log('PASS all 3 chase distances and FOV endpoints at 30/60/120 fps');
const source=fs.readFileSync('game.template.html','utf8');
const DRIVER_OFFSETS=eval(fs.readFileSync('cockpit.js','utf8')+';DRIVER_OFFSETS');
const time=0,activeCar={id:'bmw'},bodyPivot=new T.Group(),abs=Math.abs;
const v=20,yaw=0,dt=.016,brake=true;
bodyPivot.position.y=.38;const eyeView=eval(fs.readFileSync("cockpit.js","utf8")+";eyeView");
window.DXCar={follow:()=>0,inertia:()=>0};
const pose=eval('(rear,v)=>{'+source.slice(source.indexOf('    const backwards=rear'),source.indexOf('    disc.lookAt(camera.position);',source.indexOf('    const backwards=rear')))+'}');
for (cam=0;cam<3;cam++){
 pose(false,20);
 assert.equal(camera.position.x,cam===2?-.355:cam===0?47.43:47);
 assert.equal(camera.position.z,[7.35,-2.54,.36-.14][cam]);
 assert.equal(camera.position.y,[1.94,.61,1.186][cam]);
 assert.equal(camera.near,cam===2?.035:.055);
 pose(true,20);assert(camera.position.z<0&&camera.near===.055);
 pose(false,-2);assert(camera.position.z<0);
}
const panel=$('panel'),playing=true,clearInputs=()=>{},race=()=>{};
panel.showModal=()=>panel.open=true;panel.close=()=>panel.open=false;
panel.getBoundingClientRect=()=>({left:40,top:30,right:400,bottom:250});
eval(source.slice(source.indexOf('  function pause()'),source.indexOf('  const P=window.DXPlay, D=')));
$('pause').onclick();assert(panel.open);
panel.onclick({target:panel,clientX:100,clientY:40});assert(panel.open);
panel.onclick({target:panel,clientX:25,clientY:40});assert(!panel.open);
$('pause').onclick();$('dismiss').onclick();assert(!panel.open);
console.log('PASS driver, medium, far, rear view, reverse, pause and backdrop');
