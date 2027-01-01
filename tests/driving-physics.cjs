'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const ctx={window:{}};vm.createContext(ctx);
vm.runInContext(fs.readFileSync('powertrain.js','utf8')+'\n'+fs.readFileSync('driveDynamics.js','utf8')+'\nwindow.profiles=drivetrains;',ctx);
const {DXDynamics:D,profiles}=ctx.window;
const defaults={steer:0,gas:false,brake:false,boost:false,slide:false,assist:0,surface:'asphalt',sim:true,power:90,grip:81,smoothing:50};
let passed=0;const results=[];
function test(name,fn){try{const detail=fn();passed++;results.push({name,status:'PASS',...detail});}catch(e){results.push({name,status:'FAIL',error:e.message});console.error('FAIL '+name+': '+e.message)}}
function make(speed=0){let s={};D.reset(s);s.v=speed;s.x=s.z=0;return s}
function run(s,p,ctrl,seconds,fps,check){for(let f=0;f<Math.round(seconds*fps);f++){const dt=1/fps,n=Math.ceil(dt*120-1e-10),h=dt/n;for(let i=0;i<n;i++){D.step(s,{...defaults,...ctrl},p,h);s.x-=Math.sin(s.heading)*s.v*h;s.z-=Math.cos(s.heading)*s.v*h;assert([s.v,s.x,s.z,s.turn,s.yaw,s.heading,s.tyre,s.wheelAngle].every(Number.isFinite));check?.(s,h)}}return s;}
const near=(a,b,e=1e-7)=>assert(Math.abs(a-b)<e,a+' vs '+b);
for(const [id,p] of Object.entries(profiles)){
 for(const fps of [10,30,60,120,144]){
  test(id+' straight accel '+fps+'fps',()=>{const s=run(make(),p,{gas:true},8,fps);near(s.x,0);near(s.yaw,0);near(s.wheelAngle,0);assert(s.v>20&&s.v<p.top/3.6);return {speedKmh:+(s.v*3.6).toFixed(2)}});
  test(id+' stopped front wheels '+fps+'fps',()=>{const s=run(make(),p,{steer:1},2,fps);near(s.v,0);near(s.x,0);near(s.z,0);near(s.yaw,0);assert(s.wheelAngle>.35);});
  test(id+' reverse delay and forward '+fps+'fps',()=>{const s=run(make(8),p,{brake:true},.20,fps);assert(s.v>0);run(s,p,{gas:true,brake:true},2,fps);near(s.v,0);run(s,p,{brake:true},.20,fps);near(s.v,0);run(s,p,{brake:true,surface:'snow'},1,fps);assert(s.v<-.3&&s.v>=-7);run(s,p,{gas:true},2,fps);assert(s.v>0);});
  test(id+' manual recenter '+fps+'fps',()=>{const s=run(make(20),p,{steer:1,gas:true},1,fps);assert(s.yaw>.1);run(s,p,{gas:true},.8,fps);near(s.turn,0);near(s.wheelAngle,0);const y=s.yaw;run(s,p,{gas:true},2,fps);near(s.yaw,y);return {releaseResidualDeg:+(s.turn*180/Math.PI).toFixed(4)}});
  test(id+' frame repeatability '+fps+'fps',()=>{const a=make(),b=make();for(const ctrl of [{gas:true},{gas:true,steer:.7},{gas:true,steer:-.3},{brake:true},{}]){run(a,p,ctrl,2,fps);run(b,p,ctrl,2,120)}assert(Math.hypot(a.x-b.x,a.z-b.z)<.13);assert(Math.abs(D.wrap(a.yaw-b.yaw))<.007);assert(Math.abs(a.v-b.v)<.04);return {positionDeltaM:+Math.hypot(a.x-b.x,a.z-b.z).toFixed(5)}});
 }
 for(const surface of ['asphalt','water','dirt','snow']){
  for(const speed of [12,30,55]){
   test(id+' tyre friction '+surface+' '+speed*3.6+'kmh',()=>{let peak=0;const s=run(make(speed),p,{gas:true,steer:1,surface},2,60,s=>{const lateral=Math.abs(s.v*s.yawRate);peak=Math.max(peak,lateral);assert(lateral<=s.maxLat+.001);assert(Math.hypot(lateral,s.longitudinal)<=s.maxLat+.002);assert(Math.abs(s.wheelAngle)<.66);});assert(s.yaw>0);return {peakLateralMs2:+peak.toFixed(3)}});
  }
  test(id+' wet/offroad braking '+surface,()=>{const s=make(24);run(s,p,{brake:true,gas:true,surface},4,120);assert(s.v>=0);return {stoppingDistanceM:+(-s.z).toFixed(2)}});
  test(id+' left/right symmetrical '+surface,()=>{const a=run(make(18),p,{gas:true,steer:1,surface},2,60),b=run(make(18),p,{gas:true,steer:-1,surface},2,60);near(a.x,-b.x);near(a.z,b.z);near(a.yaw,-b.yaw);near(a.v,b.v)});
 }
 test(id+' explicit drift only',()=>{let normal=0,slide=0;run(make(23),p,{gas:true,steer:1},2,120,s=>normal=Math.max(normal,s.slip));run(make(23),p,{gas:true,steer:1,slide:true},2,120,s=>slide=Math.max(slide,s.slip));assert(normal<.21&&slide>.21&&slide<1.25,normal+' normal '+slide+' drift');return {normalSlipDeg:+(normal*180/Math.PI).toFixed(2),handbrakeSlipDeg:+(slide*180/Math.PI).toFixed(2)}});
 test(id+' steering in reverse',()=>{const s=run(make(-5),p,{steer:1,brake:true},1,120);assert(s.yaw<0&&s.v<0)});
 test(id+' wet vs dry stopping',()=>{const dry=run(make(22),p,{brake:true,gas:true,surface:'asphalt'},6,120),wet=run(make(22),p,{brake:true,gas:true,surface:'water'},6,120),snow=run(make(22),p,{brake:true,gas:true,surface:'snow'},6,120);assert(-dry.z< -wet.z&&-wet.z< -snow.z);return {dryM:+(-dry.z).toFixed(2),wetM:+(-wet.z).toFixed(2),snowM:+(-snow.z).toFixed(2)}});
}
const report={passed,total:results.length,results};
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2));
console.log('Driving simulation: '+passed+'/'+results.length+' passed');
if(passed!==results.length)process.exit(1);
