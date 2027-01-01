global.window=global;global.DXMobile={touch:false,isMobile:false};const isMobile=false,finishDXMaterial=()=>new THREE.MeshPhysicalMaterial();const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync('index.html','utf8');
const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
scripts.forEach(s=>new Function(s));
require('../vendor.min.js');
const T=THREE,mapsDX={drops:new THREE.Texture()},lampTag=()=>{};
eval(scripts.find(s=>s.includes('window.DXGfx =')));
eval(scripts.find(s=>s.includes('const composer=new EffectComposer')));
const car=new T.Group(),scene=new T.Scene(),camera=new T.PerspectiveCamera(),tailLamps=[];
let paint,stockColor;const bodyPivot=new T.Group();car.add(bodyPivot);
const player=fs.readFileSync('player.js','utf8');
eval(player.slice(player.indexOf('function satinDX'))+player.slice(player.indexOf('function finishMaterial'),player.indexOf('async function loadPlayer'))+';global.beams=headBeams;global.bulbs=headLamps;');
for(const name of ['painttnr','glass','emit','red_glass','wmit_red','rubber']){
 const m=finishMaterial(new T.MeshStandardMaterial({name}));
 if(name==='painttnr'){assert.equal(m.envMapIntensity,.85);assert.equal(m.roughness,.72);assert.equal(m.metalness,.18);assert(!m.transparent&&m.depthWrite&&m.side===T.FrontSide&&m.opacity===1&&!m.isMeshPhysicalMaterial)}
 if(name==='glass')assert.equal(m.transmission,.9);car.add(new T.Mesh(new T.BoxGeometry(),m));
}
scene.add(car);
let hits=0,enabled=true;
const renderer={getPixelRatio:()=>1,capabilities:{maxSamples:4},extensions:{has:()=>true},getDrawingBufferSize:v=>v.set(800,400),setSize(){},setRenderTarget(){},render(){}};
EffectComposer.prototype.render=function(){
 const [base,ao,bloom,dof,grade]=this.passes;
 assert(base instanceof RenderPass&&ao instanceof SSAOPass&&dof instanceof BokehPass&&grade instanceof ShaderPass);
 assert.deepEqual([bloom.threshold,bloom.strength,bloom.radius],[1,.35,.4]);
 assert.equal(bloom.enabled,enabled);
 if(dof.enabled)hits++;
};
const gfx=DXGfx.create({T,car,scene,camera,renderer,reflectRoad(){},fx:()=>({bloom:enabled,blur:0,grade:1})});
gfx.carBuilt();for(let i of [0,1,2,3]){gfx.quality(i);gfx.preview(0);gfx.render(.016,{v:0});assert.equal(hits,i+1)}
enabled=false;gfx.render(.016,{v:0});assert.equal(hits,4);console.log('PASS composer order, materials, quality modes, bloom toggle and still-only lens');
global.DXPlay={altitude:()=>0,biome:1};
const axles=[],headBeams=global.beams,playing=false,impact={righting:false},dxMotor={wheelbase:2.78};
eval(player.slice(player.indexOf('function buildWheels'),player.indexOf('function applyPaint')));
installBeams();setBeams(true);assert.equal(headBeams.length,2);
assert(headBeams.every(m=>m.isSpotLight&&m.visible&&m.target.position.z<m.position.z&&m.target.position.y===0));
setBeams(false);assert(headBeams.every(m=>!m.visible));
const geo=new T.BufferGeometry(),xyz=[],ids=[];
for(const x of [-.88,.88])for(const z of [-1.39,1.39]){
 const g=new T.BoxGeometry(.28,.72,.72).translate(x,.36,z);
 ids.push(...Array.from(g.index.array,i=>i+xyz.length/3));xyz.push(...g.attributes.position.array);
}
geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setIndex(ids);
const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({name:'sidetyre'}));car.add(mesh);car.updateMatrixWorld(true);
buildWheels([{mesh,tyre:true,named:true}]);
assert.equal(axles.filter(a=>a.radius).length,4);
installExhaust();
welcomeLights(false);assert(bulbs[0].emissiveIntensity===0);
welcomeLights(true);
tickLights(.3,false);assert.equal(bulbs[0].emissiveIntensity,1.75);
assert.equal(tailLamps[0].emissiveIntensity,1.75);assert.equal(headBeams[0].intensity,95);
tickLights(.3,false);assert.equal(bulbs[0].emissiveIntensity,3.5);
assert.equal(headBeams[0].intensity,190);
for(let f=0;f<60;f++)suspension(1/60,70,true,true,false,36);
assert(bodyPivot.rotation.z<-.04&&bodyPivot.rotation.z>-.07);assert(bodyPivot.rotation.x>.03);
for(let f=0;f<60;f++)suspension(1/60,0,false,false,true,25);
assert(bodyPivot.rotation.x<-.04);
rollCar(0,true,.36,.016);assert(tailLamps.every(m=>m.emissiveIntensity===5));
axles.forEach(a=>assert(Math.abs(a.spin.rotation.x+1)<1e-5));
rollCar(1,true,0,.016);assert(axles[0].steer.rotation.y>axles[2].steer.rotation.y&&axles[2].steer.rotation.y>0);assert.equal(axles[1].steer.rotation.y,0);
rollCar(0,false,-.36);assert(axles.every(a=>Math.abs(a.spin.rotation.x)<1e-5));
assert(tailLamps.every(m=>m.emissiveIntensity===3.5));
eval(scripts.find(s=>s.includes('window.DXCar=')).slice(scripts.find(s=>s.includes('window.DXCar=')).indexOf('window.DXCar=')));
for(const fps of [30,60,120]){
 DXCar.reset();let f;
 for(let i=0;i<fps;i++)f=DXCar.fov({v:62,boost:true},true,1/fps);
 assert(Math.abs(f-10*(1-Math.exp(-5)))<1e-5);
 assert(DXCar.fov({v:62,boost:false},true,1/fps)<f);
 assert.equal(DXCar.follow({heading:0},1/fps),0);
 const lag=DXCar.follow({heading:.1,drift:true},1/fps);assert(lag>0&&lag<.1);
}
const world=new T.Group(),ctx={T,renderer,camera,car,world,marks:{},red:new T.MeshBasicMaterial(),white:new T.MeshBasicMaterial(),fx:()=>({smoke:true})};
let smokeFX;
new Function("DXGfx",scripts.find(s=>s.includes("Tyre smoke, continuous")))({use:f=>smokeFX=f({ctx})});
smokeFX.quality({smoke:320});smokeFX.carBuilt();smokeFX.reset();
for(let i=0;i<12;i++)smokeFX.update(1/60,{drift:true,v:30,x:0,z:-i*.5,yaw:0,heading:0,elevation:0});
const [smoke,skids]=world.children;
assert(skids.geometry.drawRange.count>0);
const pos=smoke.geometry.attributes.puffCenter.array;
assert(pos[0]<0&&pos[3]>0);
smokeFX.reset();assert.equal(skids.geometry.drawRange.count,0);
console.log('PASS wheels, reverse, steering, spotlights, brake, FOV 30/60/120, lag, paired smoke, skids, reset');
{
const buttons=['a','w','s','n',' '].map(k=>({dataset:{k},setPointerCapture(){},classList:new Set()}));
buttons.forEach(b=>b.classList.remove=b.classList.delete);
const handlers={},add=(n,fn)=>{const old=handlers[n];handlers[n]=e=>{old?.(e);fn(e)}};
const doc={querySelectorAll:()=>buttons,addEventListener:add,querySelector:()=>null};
const ui=html.slice(html.indexOf('  // Track each finger'),html.indexOf('  let tyre = 25,'));
const nodes={},get=id=>nodes[id]??={open:false,setAttribute(){},classList:{toggle(){},add(){},remove(){}},getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})};
const sim=new Function('document','addEventListener','window','$',`
 let keys={},playing=true,v=20,save={},persist=()=>{},v5OrbitActive=false;const M={v5:false};
 const {sin,cos,abs,max,PI:pi}=Math,clamp=(t,a,b)=>Math.min(b,max(t,a));
 ${ui}
 return {save,keys:()=>keys,onkeydown,onkeyup,steeringInput,pedalSlide,speed:x=>v=x}`)(doc,add,{DXPlay:{steer:()=>0},DXUI:{photo:{on:false}}},get);
const touch=(i,id)=>buttons[i].onpointerdown({button:0,pointerId:id,preventDefault(){}});
touch(0,1);touch(1,2);touch(2,3);touch(3,4);
let k=sim.keys();assert(k.a&&k.w&&k.s&&k.n);
sim.save.sensitivity=60;assert.equal(sim.steeringInput(),.6);sim.save.sensitivity=100;
touch(4,8);assert(k[' ']&&k.a&&k.w);handlers.pointerup({pointerId:8});
assert(!k[' ']&&sim.pedalSlide(.02,1));
touch(4,8);handlers.pointercancel({pointerId:8});assert(!k[' ']);
touch(1,5);handlers.pointerup({pointerId:2});assert(k.w);
handlers.pointercancel({pointerId:3});assert(k.w&&k.a&&!k.s);
sim.onkeydown({key:'w',code:'KeyW',preventDefault(){}});
buttons[1].onlostpointercapture({pointerId:5});assert(k.w);
sim.onkeyup({key:'w',code:'KeyW'});assert(!k.w);
doc.hidden=true;handlers.visibilitychange();assert(!sim.keys().a&&!buttons[0].classList.has('held'));
assert(!sim.pedalSlide(.01,1));
nodes.wheelMode.onclick();
const drag=(x,y)=>nodes.handwheel.onpointerdown({button:0,pointerId:9,clientX:x,clientY:y,preventDefault(){}});
const move=(x,y)=>handlers.pointermove({pointerId:9,clientX:x,clientY:y});
drag(50,0);move(100,50);assert.equal(sim.steeringInput(),-1);
touch(1,6);touch(3,7);touch(2,8);handlers.pointerup({pointerId:8});
assert(sim.keys().w&&sim.keys().n&&!sim.pedalSlide(.6,-1));assert(!sim.pedalSlide(.1,-1));
sim.speed(5);touch(2,10);assert(!sim.pedalSlide(.01,-1));
handlers.pointercancel({pointerId:9});assert.equal(sim.steeringInput(),0);
drag(50,50);move(26,50);assert.equal(sim.steeringInput(),.5);
nodes.padsMode.onclick();assert.equal(sim.steeringInput(),0);assert(!sim.keys().w);
console.log('PASS simultaneous steering, gas, drift, NOS, cancel, duplicate touches, keyboard and hide');
}
{
const pulses=[];
global.DXMobile={buzz:ms=>pulses.push(ms)};
DXCar.reset();
for(const [gear,drift,boost] of [[1,0,0],[2,0,0],[2,1,0],[2,1,1],[2,1,1]])DXCar.feedback({drift,boost},gear);
assert.deepEqual(pulses,[15,15,15]);
for(const fps of [30,60,120]){
 DXCar.reset();let a=0;
 for(let i=0;i<fps/2;i++)a=DXCar.steer(a,1,55,false,1/fps);
 assert(Math.abs(a-(1-Math.exp(-2.15)))<.00001);
 for(let i=0;i<fps/2;i++)a=DXCar.steer(a,0,55,false,1/fps);
 assert(a<.02);
 DXCar.inertia({v:20},1/fps);assert(DXCar.inertia({v:21},1/fps)>0);
}
let els={};const get=id=>els[id]??={textContent:'',getAttribute(k){return this[k]},setAttribute(k,v){this[k]=v}};
const engine=new Function(html.slice(html.indexOf("  const GEARS ="),html.indexOf("  let ac = null"))+'return engine')();
const gauge=new Function('$','window',html.slice(html.indexOf('  let shownRPM='),html.indexOf('  const photo = { on:'))+'return tacho')(get,{DXAudio:{engine}});
gauge({v:30},null,.016);assert(+get('speedNum').textContent>0&&+get('speedNum').textContent<108);assert.equal(get('gearNum').textContent,'D4');
assert(+get('rpmBar')['stroke-dashoffset']>50);
for(let f=0;f<60;f++)gauge({v:30},null,1/60);assert.equal(get('speedNum').textContent,'108');gauge({v:-3},65,.016);assert.equal(get('gearNum').textContent,'R');
for(const q of [0,1,2])for(const [dpr,expected] of [[.75,1],[1,1],[1.5,1.5],[2,2],[3,2]]){
const resize=new Function('window','save','renderer','camera','lights','DXPlay','gfx','chooseLod','$','const pressure=0,phoneDetail=()=>{},isMobile=true,document={},dxBoot={lite:false};let low,innerWidth=844,innerHeight=390,expanded=false;'+html.slice(html.indexOf('  function resize() {'),html.indexOf('  onresize = resize;'))+'resize()');
resize({DXMobile:{touch:true,phone:()=>true},devicePixelRatio:dpr},{q},{setSize(w,h){assert.deepEqual([w,h],[844,390])},setPixelRatio:r=>assert.equal(r,Math.min(dpr,[.84,.72,.9][q]))},{updateProjectionMatrix(){}},{},{},null,()=>{},get);
}
console.log('PASS haptic edges, steering/centering 30/60/120Hz, acceleration lag, live HUD, mobile DPR');
}

const jets=bodyPivot.children.filter(o=>o.userData.flame);
assert.equal(jets.length,4);
const exhaust=(gear,rpm,gas)=>smokeFX.update(1/60,{engine:{gear,rpm},gas,v:25,x:0,z:0,elevation:0,yaw:0,heading:0});
exhaust(1,7500,true);assert(jets.every(o=>!o.visible));
exhaust(2,4250,true);assert(jets.every(o=>o.visible));
for(let i=0;i<10;i++)exhaust(2,5000,true);
assert(jets.every(o=>!o.visible));
for(let i=0;i<5;i++)exhaust(2,5000,true);
exhaust(2,4900,false);assert(jets.every(o=>o.visible));
console.log('PASS welcome light curve, suspension, backfire on shift and lift');

assert(gfx.TIERS.filter(t=>t.post).every(t=>t.samples===4));assert(html.includes("antialias:!dxBoot.lite")&&html.includes("context:gl,alpha:true,antialias:true"));console.log('PASS 4x MSAA, garage composer and AA');
