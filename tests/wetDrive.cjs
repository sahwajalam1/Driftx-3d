'use strict';
global.window=global;
require('../vendor.min.js');
const T=THREE,fs=require('node:fs'),assert=require('node:assert/strict');
const pi=Math.PI,{abs,max,min}=Math,M={cityStart:true},isMobile=true;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),world=new T.Group(),car=new T.Group();
const mapsDX={tree:new T.Group(),leaf:new T.Texture()},state={yaw:0,brake:false};
const stripX=-810,pavement=new Map(),cellKey=()=>0,paint={color:new T.Color()},activeCar={id:'jesko'};
let now=0,passes=0,target=null,pressure=0,cam=0,turn=0;
const performance={now:()=>now},save={q:1};
const renderer={getRenderTarget:()=>target,setRenderTarget:o=>target=o,render(s,c){
  assert.notEqual(s,scene);assert.equal(target.width,384);passes++;
}};
function cloneDriver(model){const o=new T.Group();o.add(new T.Mesh());o.userData.model=model;return o}
function spinDriver(){}
eval(fs.readFileSync('wetDrive.js','utf8')+`
buildDriveAutumn();
function run(){
 for(let i=0;i<60;i++){now+=1000/60;car.position.x+=.28;wetDriveStep();assert.equal(target,null)}
}
run();const first=passes;assert(first>10&&first<=18);
pressure=2;run();const reduced=passes-first;assert(reduced>0&&reduced<=8);
now+=250;wetDriveStep();const stopped=passes;now+=250;wetDriveStep();assert.equal(passes,stopped);
state.frozenZone=true;car.position.x+=4;wetDriveStep();assert.equal(driveWet.wetGain.value,0);
assert.equal(passes,stopped);console.log('PASS mobile refresh budget',first,reduced,'idle and winter skip');
`);
