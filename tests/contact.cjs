'use strict';
const assert=require('node:assert/strict'),fs=require('fs');
const followDeck=()=>{state.elevation=0},cityWalls=()=>{};
let grid=null,x,z,yaw,v,heading,cooldown,traffic=[],state={},lost=0;
const challenge={collide(){lost++}},car={rotation:{}},DXMobile={buzz(){}},surfaceY=()=>0;
const sim=eval(fs.readFileSync('collision.js','utf8')+';({boxAt,overlap,moveBody,clearImpact,impact,impactStep,walls,resolveContact})');
const {boxAt,overlap,moveBody,clearImpact,impact,impactStep,walls,resolveContact}=sim;
function start(){
 clearImpact();lost=0;state={};traffic=[];x=z=yaw=heading=cooldown=0;v=68;
}
for(const [w,l] of [[1.06,2.285],[1.3,5.09],[1.3,4.09]]){
 for(const angle of [0,.35,Math.PI/2,Math.PI]){
  for(const fps of [10,30,60,120]){
    start();
    const obj={visible:true,rotation:{y:angle},position:{x:0,y:0,z:-11}};
    const b={width:w,length:l,obj,lastX:0};traffic=[b];
    for(let i=0;i<fps&&!state.contact;i++){
      b.lastZ=obj.position.z;obj.position.z+=14/fps;
      moveBody(1/fps);
    }
    assert(state.contact&&b.blocked&&lost===1);
    assert(!overlap(boxAt(x,z,yaw,1.01,2.41),boxAt(0,obj.position.z,angle,w,l)));
    assert(z>obj.position.z);
    if(angle===0)assert(v<0);
  }
 }
}
start();x=200;z=200;
for(let i=0;i<120;i++)moveBody(.1);
assert(z<-600&&!lost);
start();walls.segment(-6,-5,6,-5);moveBody(.1);assert(state.hit&&v<0&&z>-2.6);
start();x=1;z=0;v=25;
resolveContact(boxAt(0,-4.4,0,1,2.2));assert(impact.spin!==0);
start();impact.vx=63;v=0;
resolveContact(boxAt(2,0,0,1.2,2));
let flipped=false;
for(let i=0;i<240;i++){impactStep(1/120);if(impact.righting)flipped=true}
assert(flipped&&!impact.righting&&Math.abs(impact.roll)<.01);
start();car.rotation.x=Math.PI;moveBody(.01);assert(impact.righting);
car.rotation.x=0;for(let i=0;i<20;i++)moveBody(.1);
assert(!impact.righting&&impact.roll===0);
console.log('PASS traffic OBB, moving head-on and angled impacts at 10–120 fps, off-road, wall, spin and rollover recovery');
