const fs=require('node:fs'),assert=require('node:assert/strict');
eval(fs.readFileSync('powertrain.js','utf8')+`
for(const [id,p] of Object.entries(drivetrains)){
 for(const hz of [30,60,120]){
  let u=0,t=0,x=0,sprint,quarter;
  while(t<120&&u<p.top/3.6){
    u=Math.min(p.top/3.6,u+thrust(p,u)/hz);x+=u/hz;t+=1/hz;
    if(u>=100/3.6&&!sprint)sprint=t;
    if(x>=402.336&&!quarter)quarter=t;
  }
  assert(Math.abs(sprint-p.sprint)<.06);
  assert(quarter>sprint&&quarter<16);
  assert.equal(u,p.top/3.6);
  assert.equal(engineCurve(p,u).gear,p.gears.length);
  if(hz===60)console.log(id,sprint.toFixed(2),quarter.toFixed(2),p.top);
 }
}
`);
