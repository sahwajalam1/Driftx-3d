// OBB contacts in the horizontal plane. Height is checked separately.
function boxAt(x,z,yaw,w,l){
  return {x,z,c:Math.cos(yaw),s:Math.sin(yaw),w,l};
}
function overlap(a,b){
  const x=a.x-b.x,z=a.z-b.z;
  let depth=Infinity,nx=0,nz=0;
  function axis(u,v){
    const d=x*u+z*v;
    const r=a.w*Math.abs(a.c*u-a.s*v)+a.l*Math.abs(a.s*u+a.c*v)
           +b.w*Math.abs(b.c*u-b.s*v)+b.l*Math.abs(b.s*u+b.c*v)-Math.abs(d);
    if(r<=0)return false;
    if(r<depth){depth=r;nx=d<0?-u:u;nz=d<0?-v:v}
    return true;
  }
  if(axis(a.c,-a.s)&&axis(a.s,a.c)&&axis(b.c,-b.s)&&axis(b.s,b.c))return {nx,nz,depth};
  return null;
}
function wallGrid(){
  const cells=new Map(),cell=n=>Math.floor(n/16);
  function insert(box){
    const w=Math.abs(box.c)*box.w+Math.abs(box.s)*box.l+3;
    const l=Math.abs(box.c)*box.l+Math.abs(box.s)*box.w+3;
    for(let i=cell(box.x-w);i<=cell(box.x+w);i++)
      for(let j=cell(box.z-l);j<=cell(box.z+l);j++){
        const key=i+','+j;
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(box);
      }
  }
  function segment(x,z,u,v){
    const length=Math.hypot(u-x,v-z);
    if(length<.015)return;
    insert(boxAt((x+u)/2,(z+v)/2,Math.atan2(u-x,v-z),.045,length/2));
  }
  return {insert,segment,near:(x,z)=>cells.get(cell(x)+','+cell(z))};
}
const walls=wallGrid();
const impact={vx:0,vz:0,spin:0,roll:0,omega:0,delay:0,righting:false,lock:0};
function clearImpact(){
  Object.assign(impact,{vx:0,vz:0,spin:0,roll:0,omega:0,delay:0,righting:false,lock:0});
  car.rotation.x=car.rotation.z=0;
}
function impactStep(h){
  const f=impact;
  f.lock=Math.max(0,f.lock-h);
  yaw+=f.spin*h;f.spin*=Math.exp(-4*h);
  f.vx*=Math.exp(-4.6*h);f.vz*=Math.exp(-4.6*h);
  if(!f.righting){
    f.omega+=(-21*f.roll-4.3*f.omega)*h;
    f.roll+=f.omega*h;
    if(Math.abs(f.roll)>Math.PI/2){
      f.righting=true;f.delay=.48;f.omega=0;
    }
  }else{
    v*=Math.exp(-6*h);
    f.spin*=Math.exp(-7*h);
    if(f.delay>0){
      f.delay-=h;
      f.roll+=(Math.sign(f.roll)*Math.PI-f.roll)*(1-Math.exp(-9*h));
    }else{
      f.roll*=Math.exp(-8*h);
      if(Math.abs(f.roll)<.02){f.roll=f.omega=0;f.righting=false;f.lock=.6;heading=yaw}
    }
  }
}
function resolveContact(b,bx=0,bz=0,moving=false){
  const hit=overlap(boxAt(x,z,yaw,1.01,2.41),b);
  if(!hit)return false;
  const {nx,nz,depth}=hit,f=impact;
  x+=nx*(depth+.002);z+=nz*(depth+.002);
  const fx=-Math.sin(heading),fz=-Math.cos(heading);
  const vx=fx*v+f.vx,vz=fz*v+f.vz;
  const speed=(bx-vx)*nx+(bz-vz)*nz;
  if(speed>.01){
    const glide=!moving&&speed<Math.hypot(vx,vz)*.65;
    const bounce=glide?0:speed>2?.24:0;
    const dx=vx+nx*(1+bounce)*speed,dz=vz+nz*(1+bounce)*speed;
    const forward=dx*fx+dz*fz;
    v=Math.max(-10,Math.min(Math.max(68,Math.abs(v)),forward));
    f.vx=(dx-v*fx)*.94;f.vz=(dz-v*fz)*.94;
    const side=nx*Math.cos(yaw)-nz*Math.sin(yaw);
    const lever=Math.max(-1,Math.min(1,((b.x-x)*nz-(b.z-z)*nx)/3));
    if(glide){
      const tangent=Math.atan2(-dx,-dz)+(v<0?Math.PI:0);
      const delta=Math.atan2(Math.sin(tangent-heading),Math.cos(tangent-heading));
      heading+=delta*.72;
      v=Math.sign(v||1)*Math.hypot(dx,dz)*.995;
      f.vx=dx+Math.sin(heading)*v;f.vz=dz+Math.cos(heading)*v;
      f.spin*=.35;
    }
    if(!glide&&speed>1&&!f.lock&&!f.righting){
      f.spin=Math.max(-2.3,Math.min(2.3,f.spin+lever*speed*.085));
      f.omega-=side*speed*(speed>41?.38:.075);
      f.lock=.18;
    }
    if(speed>1&&!cooldown){cooldown=.28;DXMobile.buzz(35)}
    state.hit=side<0?-1:1;
  }
  if(!state.contact)challenge.collide();
  state.contact=true;
  return true;
}
// Substep both moving bodies together, including at the 100 ms frame cap.
function moveBody(dt,pivotX=0,pivotZ=0){
  const stepControl=typeof pivotX==="function"?pivotX:null;
  if(stepControl)pivotX=pivotZ=0;
  if(!dt)return;
  const moving=grid?traffic.concat(grid.bots):traffic;
  if(!impact.righting&&impact.roll===0&&Math.cos(car.rotation.z)*Math.cos(car.rotation.x)<0){
    impact.roll=Math.PI;impact.righting=true;impact.delay=.48;
  }
  const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;
  for(let i=1;i<=steps;i++){
    impactStep(h);
    const pivot=stepControl?.(h);
    x+=(pivot?.dx||0)+pivotX/steps+(impact.vx-Math.sin(heading)*v)*h;
    z+=(pivot?.dz||0)+pivotZ/steps+(impact.vz-Math.cos(heading)*v)*h;
    followDeck();cityWalls();
    const near=walls.near(x,z);
    if(near)for(const b of near)resolveContact(b);
    for(const b of moving){
      if(!b.obj.visible)continue;
      const p=b.obj.position;
      if(Math.abs(p.x-x)>12||Math.abs(p.z-z)>12||Math.abs(state.elevation-p.y)>2.8)continue;
      const u=1-i/steps,dx=p.x-b.lastX,dz=p.z-b.lastZ;
      const other=boxAt(p.x-u*dx,p.z-u*dz,b.obj.rotation.y,b.width,b.length);
      if(resolveContact(other,dx/dt,dz/dt,true)){b.blocked=true;b.approach=0}
    }
  }
}
