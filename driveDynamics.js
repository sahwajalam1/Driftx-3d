// Shared manual-control handling model for both WebGL PC and Android WebView.
// Planar bicycle steering + bounded tyre friction, supported by existing 3D deck/contact queries.
// This is a real-time game approximation, not a full rigid-body suspension/tire simulator.
window.DXDynamics=(()=>{
  const g=9.81;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const num=(v,fallback)=>Number.isFinite(v)?v:fallback;
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const toward=(value,target,delta)=>value<target?Math.min(value+delta,target):Math.max(value-delta,target);
  const surfaceMu=Object.freeze({asphalt:1,water:.70,dirt:.65,snow:.49});
  function steering(current,input,speed,slide,dt,smoothing=50){
    input=clamp(num(input,0),-1,1);current=clamp(num(current,0),-1,1);
    const smooth=clamp(num(smoothing,50),0,100)/100;
    // Faster centering after release; no autonomous target when input is neutral.
    const rate=input===0?18-5*smooth:(slide?9.5:10.5)*(1-.55*smooth)*(1-.24*Math.min(1,Math.abs(speed)/55));
    const result=current+(input-current)*(1-Math.exp(-rate*Math.max(0,dt)));
    return input===0&&Math.abs(result)<.004?0:result;
  }
  function reset(s){
    Object.assign(s,{v:0,yaw:0,heading:0,turn:0,tyre:25,reverseWait:0,yawRate:0,wheelAngle:0,braking:false,slip:0});
  }
  function step(s,c,p,h){
    if(!(h>0))return s;
    let v=num(s.v,0),yaw=num(s.yaw,0),heading=num(s.heading,yaw);
    const steer=clamp(num(c.steer,0),-1,1);
    const gas=!!c.gas,brake=!!c.brake,boost=!!c.boost&&!brake,slide=!!c.slide&&Math.abs(v)>5;
    const gripTune=clamp(num(c.grip,81),0,100)/100;
    const surface=surfaceMu[c.surface]??1;
    const oldTyre=clamp(num(s.tyre,25),25,140);
    const tyreFactor=c.sim?(oldTyre<70?.83+.17*(oldTyre-25)/45:Math.max(.70,1-Math.max(0,oldTyre-100)*.007)):1;
    const grip=surface*clamp(num(p.grip,1),.75,1.35)*(.83+.17*gripTune)*tyreFactor;
    const maxAccel=g*grip;
    const traction=maxAccel*(1-.28*Math.abs(steer));
    const maxBrake=Math.min(num(p.brakes,11),traction);
    const power=.55+clamp(num(c.power,90),0,100)*.005+.022*clamp(num(c.upgrade,0),0,3);
    const cap=(p.top+clamp(num(c.upgrade,0),0,3)*2+(boost?24:0))/3.6;
    const before=v;
    let reverseWait=num(s.reverseWait,0),braking=false;
    // Brake through zero, hold briefly at a standstill, then reverse intentionally.
    if(brake){
      if(v>0){v=Math.max(0,v-maxBrake*h);reverseWait=0;braking=true}
      else if(gas||boost){v=0;reverseWait=0;braking=true}
      else if(v<0){v=Math.max(-7.0,v-Math.min(3.6,maxAccel*.65)*h);reverseWait=.38}
      else{
        v=0;reverseWait+=h;braking=true;
        if(reverseWait>=.38)v=-Math.min(3.6,maxAccel*.65)*h;
      }
    }else if(gas||boost){
      reverseWait=0;
      if(v<0){v=Math.min(0,v+maxBrake*h);braking=true}
      else{
        const engine=Math.max(0,thrust(p,v))*power+(boost?5:0);
        const drag=.075+.00020*v*v;
        v+=Math.max(0,Math.min(engine,traction)-drag)*h;
      }
    }else{
      reverseWait=0;
      const rolling=.48+.0010*v*v+(surface<1?(1-surface)*1.4:0);
      v=toward(v,0,rolling*h);
    }
    if(slide&&!brake)v=toward(v,0,Math.min(3.9,maxAccel*.48)*h);
    // Gravity component from existing road slope, bounded at steep seams.
    const grade=clamp(num(c.grade,0),-.30,.30);
    if(Math.abs(v)>.45&&!brake){const next=v-g*grade*h;v=v*next<0?0:next;}
    if(before<=cap)v=Math.min(cap,v);else v=Math.min(v,Math.max(cap,before-3.5*h));
    v=clamp(v,-7,Math.max(cap,before));
    if(!gas&&!boost&&!brake&&Math.abs(v)<.001)v=0;
    const turn=steering(s.turn,steer,v,slide,h,c.smoothing);
    // Low-speed steering angle and wheelbase constrain the turning radius.
    // A speed-sensitive angle limit makes lateral acceleration remain within tyre grip.
    const wheelbase=clamp(num(c.wheelbase,num(p.wheelbase,2.75)),2.1,3.3);
    const speed=Math.abs(v),lowAngle=.55*clamp(num(p.turn,1),.86,1.15);
    const longitudinal=Math.min(maxAccel,Math.abs(v-before)/h);
    const lateral=Math.sqrt(Math.max(0,maxAccel*maxAccel-longitudinal*longitudinal));
    const rateLimit=slide?Math.min(1.18,Math.max(lateral,maxAccel*.65)*1.72/Math.max(speed,4)):lateral/Math.max(speed,3);
    const limitAngle=Math.min(lowAngle,Math.atan(wheelbase*rateLimit/Math.max(speed,.4)));
    const wheelAngle=turn*limitAngle;
    let yawRate=speed<.02?0:v/wheelbase*Math.tan(wheelAngle);
    // Optional circuit assist only: small, bounded correction. Never enabled in free roam.
    if(!slide&&Math.abs(steer)<.025&&c.assist&&v>2)
      yawRate=clamp(yawRate+clamp(c.assist,-.18,.18),-rateLimit,rateLimit);
    yaw+=yawRate*h;
    // Direction of travel follows body heading with a tyre-dependent slip lag.
    // Handbrake loosens rear grip so the existing drift scoring remains playable.
    const alignment=slide?1.2+1.15*gripTune:10+5*gripTune;
    const follow=1-Math.exp(-alignment*clamp(grip,.36,1.35)*h);
    if(speed<.12)heading=yaw;
    else heading+=wrap(yaw-heading)*follow;
    // Wrap both angles together to prevent precision loss after repeated donuts.
    const wrapped=wrap(yaw);heading=wrapped-wrap(yaw-heading);yaw=wrapped;
    const slip=Math.abs(wrap(yaw-heading));
    let tyre=clamp(num(s.tyre,25),25,140);
    if(c.sim)tyre=clamp(tyre+(slip*speed*1.65-(tyre-25)*.045)*h,25,140);else tyre=toward(tyre,25,5*h);
    Object.assign(s,{v,yaw,heading,turn,tyre,reverseWait,yawRate,wheelAngle,braking,slip,maxLat:maxAccel,longitudinal,lateralBudget:lateral});
    return s;
  }
  return {step,reset,steering,surfaceMu,wrap};
})();
