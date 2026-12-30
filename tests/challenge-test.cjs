const assert=require('node:assert/strict'),fs=require('fs');
global.window=global;require('../vendor.min.js');const T=THREE;
const save={},DXPlay={mapIndex:3,earn(){}},max=Math.max,abs=Math.abs,tau=2*Math.PI,clamp=(v,a,b)=>Math.min(Math.max(v,a),b);
const storage=new Map(),localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
const world=new T.Group(),car=new T.Group();car.add(new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({name:'painttnr'})));
const surfaceY=()=>0,slope=()=>{},persist=()=>{};
const ui={},$=id=>ui[id]??={textContent:'',classList:{remove(){},add(){}}};
let x=100,z=0,yaw=0,runTime=10,state={drift:true,hit:0},v=30,combo=0,delay=0,points=0,cooldown=0;
eval(fs.readFileSync('challenge.js','utf8')+';global.dx=challenge');
dx.reset();
for(let i=1;i<=62;i++){dx.score(.1,.4,1);dx.replay(.1);
 if(i===16)assert.match(ui.chain.textContent,/×2/);
 if(i===31)assert.match(ui.chain.textContent,/×3/);
 if(i===61)assert.match(ui.chain.textContent,/×5/);}
state.hit=1;dx.score(.1,.5,1);assert.equal(combo,0);assert.equal(points,0);
state.hit=0;dx.score(.1,.5,1);state.drift=false;dx.score(.81,0,1);assert(points>0);
assert(storage.has('dxDrift2-3'));
function near(side){let b={};return [11,6,3,-2,-5,-6,-7].filter(d=>dx.pass(b,d,side,4.3)).length}
assert.equal(near(2.6),1);assert.equal(near(1),0);assert.equal(near(3.5),0);v=15;assert.equal(near(2.4),0);
dx.reset();
function lap(n){
 for(let i=1;i<=n+1;i++){let a=-tau*i/n;x=100*Math.cos(a);z=100*Math.sin(a);yaw=-a;dx.replay(.1)}
}
lap(300);
const ghost=storage.get('dxLap2-3');assert(ghost);assert(!storage.has('dxDrift2-3'));
x=100;z=0;yaw=0;dx.reset();lap(400);assert.equal(storage.get('dxLap2-3'),ghost);assert(world.children.length===1);
x=100;z=0;yaw=0;dx.reset();lap(250);assert(JSON.parse(storage.get('dxLap2-3')).length<JSON.parse(ghost).length);
console.log('PASS multipliers, bank, impact, single near miss, drift save, faster lap replaces ghost, slower lap retained');
const source=fs.readFileSync('game.template.html','utf8');
eval(source.slice(source.indexOf('  function slipGain'),source.indexOf('  return {\n    engine,')));
const level=yaw=>slipGain({yaw,heading:0,v:33});
assert.equal(level(0),0);assert(level(.6)>level(.22));assert.equal(level(-.4),level(.4));
console.log('PASS slip-angle sound');
