// Called once per physics step. The default longitudinal model stays in drive().
const driftControl={
  reset(s){
    this.hold=this.loose=this.omega=this.dx=this.dz=0;
    s.burnout=s.drift=s.hardStop=false;s.slip=0;
  },
  input(dt,s,speed,gas,brake,hand,steer,locked){
    if(locked){this.reset(s);return false}
    const foot=!!hand;
    s.burnout=!!(gas&&foot&&Math.abs(speed)<.45);
    if(s.burnout||speed<=6)this.hold=0;
    else if(foot&&Math.abs(steer)>.16)this.hold=.48;
    else this.hold=Math.max(0,this.hold-dt);
    const sliding=this.hold>0;
    this.loose+=((sliding?1:0)-this.loose)*(1-Math.exp(-dt*(sliding?13:4.8)));
    s.hardStop=!!(brake&&!gas&&!hand&&!sliding&&speed>.2&&speed<8);
    return sliding;
  },
  // Move around an inside front contact, feeding displacement through normal collision substeps.
  pivot(dt,s,turn,yaw,front){
    this.dx=this.dz=0;
    if(!s.burnout){this.omega=0;return 0}
    const target=Math.abs(turn)>.08?turn*2.62:0;
    this.omega+=(target-this.omega)*(1-Math.exp(-dt*7));
    const next=yaw+dt*this.omega;
    const forward=Math.min(1.55,Math.max(.9,-(front?.z??-1.32)));
    const side=.54*Math.sign(this.omega);
    const ds=Math.sin(next)-Math.sin(yaw),dc=Math.cos(next)-Math.cos(yaw);
    this.dx=forward*ds+side*dc;this.dz=forward*dc-side*ds;
    return this.omega;
  }
};

// A drone may be in a different climate than the car.
function frozenTyres(s){
  if(M.v5)return v5Surface(s.x,s.z,s.elevation)==="snow";
  if(cam<3)return zoneIndex===2||zoneIndex===3;
  if(!maha||!loopPoints.length||s.x>=-830)return false;
  let best=Infinity,id=0;
  for(let i=0;i<loopN;i+=4){
    const p=loopPoints[i],d=(p.x-s.x)**2+(p.z-s.z)**2;
    if(d<best){best=d;id=Math.floor((i+sector/2)/sector)%4}
  }
  return id>=2;
}
