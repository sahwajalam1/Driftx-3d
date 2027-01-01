'use strict';
const DXPlay={mapIndex:12};
const fs=require('fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('game.template.html','utf8');
const maps=eval(html.slice(html.indexOf('  const CITY_CIRCUIT = '),html.indexOf('  const $ =',html.indexOf('  const CITY_CIRCUIT = ')))+';MAPS');
const {sin,cos,abs,PI:pi}=Math;
for (const M of maps.filter(m=>m.forks)){
 const radius=a=>M.r0+M.amp*cos(M.n*a),bend=M.amp*M.n;
 const {forkOffset,laneAt,laneSlope}=eval(fs.readFileSync('world.js','utf8')+';({forkOffset,laneAt,laneSlope})');
 for(const [start,end,span] of M.forks){
  assert(abs(forkOffset(M,-(start+end)/2)-span)<1e-6);
  for(let i=0;i<=1000;i++){
   const a=-start-(end-start)*i/1000,off=forkOffset(M,a);
   for(const r of [radius(a),radius(a)+off]){
    assert(abs(laneAt(a,r)-r)<1e-6);
    assert(Number.isFinite(laneSlope(a,r)));
    assert(abs(laneAt(a-.01,r)-r)<M.half-1.5);
   }
  }
 }
 for(const [start,end] of M.tunnels)for(let i=0;i<=100;i++)assert.equal(forkOffset(M,-start-(end-start)*i/100),0);
 console.log('PASS',M.name,'all through lanes, splits, merges and portals');
}
