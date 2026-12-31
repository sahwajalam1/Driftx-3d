// Keep the orbit independent of race physics and replay time.
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let reveal=null;
const cover=$('reveal'),raceHUD=$('race');
const ease01=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
function beginReveal(){
  const radius=max(7.45,8.9/camera.aspect);
  const startAngle=Math.atan2(sin(angle),cos(angle));
  // One frozen frame masks the environment change while the camera eases away.
  // The WebGL drawing buffer is transient, so copy immediately after rendering.
  draw(0);
  const view=$('view');
  cover.width=min(1440,view.width);
  cover.height=Math.round(view.height*cover.width/view.width);
  cover.getContext('2d').drawImage(view,0,0,cover.width,cover.height);
  cover.hidden=false;cover.style.opacity='1';
  raceHUD.classList.add('entering');
  raceHUD.style.setProperty('--enter','0');
  reveal={radius,startAngle,time:0,start:performance.now(),duration:reducedMotion.matches?.22:1.2};
  $('points').textContent='0';$('best').textContent='BEST '+save.best;
  $('chain').textContent='';
}
function endReveal(){
  reveal=null;
  cover.hidden=true;
  cover.width=cover.height=1;
  raceHUD.classList.remove('entering');
  raceHUD.style.removeProperty('--enter');
}
function swoop(elapsed){
  const intro=reveal;
  const step=intro.time===0?Math.min(elapsed,Math.max(.001,(performance.now()-intro.start)/1000)):elapsed;
  intro.time+=step;
  const u=intro.time+1e-8>=intro.duration?1:intro.time/intro.duration,e=ease01(u);
  const mix=(a,b)=>a+(b-a)*e;
  const azimuth=state.yaw+(reducedMotion.matches?0:intro.startAngle*(1-e));
  const targetDist=[7.35,11,6.3][cam]+max(0,1-camera.aspect)*4;
  const length=mix(intro.radius,targetDist)-Math.sin(pi*e)*.88;
  const side=cam===0?.43*e:0;
  const cx=x+sin(azimuth)*length+side*cos(azimuth),cz=z+cos(azimuth)*length-side*sin(azimuth);
  const cy=mix(.66+intro.radius*.178+state.elevation,[1.94,5.3,2.05][cam]+surfaceY(cx,cz,state.elevation,3));
  camera.position.set(cx,cy-.38*sin(pi*e),cz);
  const aimX=x-sin(state.yaw)*3,aimZ=z-cos(state.yaw)*3;
  const aimY=(typeof M!=="undefined"&&M.cityStart?.49:innerHeight<500&&camera.aspect>1.5?.75:1.54)+surfaceY(aimX,aimZ,state.elevation,4);
  camera.lookAt(mix(x,aimX),mix(.66-intro.radius*.022+state.elevation,aimY),mix(z,aimZ));
  camera.fov=mix(34,cam===2?60:43);
  camera.updateProjectionMatrix();
  disc.lookAt(camera.position);
  tickLights(step,false);
  cover.style.opacity=String(1-ease01(u/.22));
  const hud=ease01((u-.54)/.46);
  raceHUD.style.setProperty('--enter',String(hud));
  if(u>.48)updateGrid(0);
  invalidate();
  draw(0);
  if(u===1)endReveal();
}
