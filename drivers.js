// Five-to-six thousand triangles per clone. Geometry and non-paint materials are shared.
const prototypes=new Map(),mobileTraffic=isMobile;
function cloneDriver(model,color){
  if(!prototypes.has(model)){
    const root=new T.Group();
    npcData[model].forEach(([xyz,index],i)=>{
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz.map(n=>n*.001),3));
      g.setIndex(index);g.computeVertexNormals();
      const m=new T.MeshStandardMaterial({color:[0xffffff,0x25323e,0x18191b][i],metalness:i===1?.1:i?.4:.18,roughness:i===1?.08:i?.32:.72,envMapIntensity:i===1?1.5:i?.8:.85,side:i?T.DoubleSide:T.FrontSide});
      root.add(new T.Mesh(g,m));
    });
    const tire=new T.CylinderGeometry(.356,.356,.29,14).rotateZ(pi/2);
    for(const side of [-1,1])for(const end of [-1,1]){
      const hub=new T.Group();hub.name='axle';
      hub.position.set(side*.86,.356,end*(model==='bmw'?1.43:1.36));
      const rim=add(hub,tire,mat(0x121416),0,0,0);
      box(rim,mat(0xb5a17f),side*.15,0,0,.02,.49,.065);
      box(rim,mat(0xb5a17f),side*.15,0,0,.02,.065,.49);
      root.add(hub);
    }
    for(const side of [-1,1]){
      box(root,flat(0xaa1710),side*.68,.72,2.23,.4,.08,.08).name='stop';
      add(root,new T.ConeGeometry(.078,.54,9).rotateX(pi/2),flat(0x72bcff),side*.44,.26,2.53).name='fire';
    }
    prototypes.set(model,root);
  }
  const obj=prototypes.get(model).clone();
  obj.children[0].material=obj.children[0].material.clone();obj.children[0].material.color.set(color);
  const lamps=flat(0xaa1710);
  for(const o of obj.children)if(o.name==='stop')o.material=lamps;
  obj.userData={lamps,model};
  spinDriver(obj,0,0,false,false);
  world.add(obj);return underCar(obj);
}
function freeDriver(obj){
  if(!obj)return;obj.removeFromParent();obj.children[0].material.dispose();obj.userData.lamps.dispose();
}
function spinDriver(obj,distance,steering,braking,boost){
  obj.userData.lamps.color.setHex(braking?0xff3822:0x85140f);
  for(const o of obj.children){
    if(o.name==="axle"){
      o.rotation.y=o.position.z<0?steering*.32:0;
      o.children[0].rotation.x-=distance/.356;
    }
    if(o.name==='fire')o.visible=!!boost;
  }
}
function lanePath(id){
  // The boulevard lanes stay on their respective decks. Cars recycle outside the active section.
  if(id===1)return [[stripX,-2360,0],[stripX,-2535,0]];
  return M.tokyo?[[160,-1327,15.7],[200,-1335,17.85],[300,-1355,22.2],[400,-1373,23],[495,-1389,23]]
    :[[-32,-717,.12],[80,-717,.12],[148,-717,.12]];
}
function placeNPC(b,dt){
  const p=b.path,dist=b.dir===1?b.p:p.getLength()-b.p;
  const t=clamp(dist/p.getLength(),0,1),a=p.getPointAt(t),h=p.getTangentAt(t);
  const r=Math.atan2(-h.x,-h.z)+(b.dir===1?0:pi),o=b.obj;
  const offset=b.v5?0:3.5,u=a.x+cos(r)*offset,w=a.z-sin(r)*offset;
  // Skip deck samples for distant traffic without changing lane progress.
  if(mobileTraffic&&(u-x)**2+(w-z)**2>145**2&&(u-camera.position.x)**2+(w-camera.position.z)**2>145**2){
    o.position.set(u,a.y,w);o.rotation.y=r;o.visible=false;return;
  }
  o.position.set(u,surfaceY(u,w,a.y,2),w);
  o.rotation.set(0,r,0,'YXZ');slope(o,r);
  o.visible=(Math.hypot(x-u,z-w)<(mobileTraffic?105:210)||cam>=3&&camera.position.distanceToSquared(o.position)<11000)&&!b.wait;
  if(o.visible)spinDriver(o,b.speed*dt,0,b.braking,false);
}
function startCityNPC(){
  const paths=[0,1].map(i=>new T.CatmullRomCurve3(lanePath(i).map(([a,b,c])=>new T.Vector3(a,c,b))));
  const ring=maha&&loopPoints.length?new T.CatmullRomCurve3(loopPoints.filter((_,i)=>i%4===0).map(p=>new T.Vector3(p.x,passHeight(p.x,p.z),p.z)),true):null;
  const n=isMobile?3:8;
  for(let i=0;i<n;i++){
    const path=ring&&i%4===2?ring:paths[i%4<2?0:1],dir=i%2?-1:1;
    const b={npc:true,slot:i,path,dir,speed:10,cruise:11+i%5,p:path.getLength()*(Math.floor(i/4)+.18)/Math.ceil(n/4),
      obj:cloneDriver(isMobile?"bmw":fleet[i%3].id,[0x315480,0xcfcfd3,0x9a3c27,0x86765a,0x294944][i%5]),width:.89,length:2.15};
    placeNPC(b,0);
    if(Math.hypot(b.obj.position.x-x,b.obj.position.z-z)<15){b.p+=24;placeNPC(b,0)}
    traffic.push(b);
  }
}
function tickNPC(b,dt){
  const cursor=trafficFrame?.[b.slot];
  if(cursor){
    const [u,speed,braking,wait]=cursor,L=b.path.getLength();
    const target=u*L,error=target-b.p;
    b.speed=speed;b.braking=!!braking;b.wait=!!wait;
    const snap=Math.abs(error)>6;
    b.p=snap?target:clamp(b.p+speed*dt+error*(1-Math.exp(-10*dt)),0,L);
    placeNPC(b,dt);
    if(snap||wait){b.lastX=b.obj.position.x;b.lastZ=b.obj.position.z}
    return;
  }
  const o=b.obj,h=o.rotation.y;
  let gap=Infinity;
  for(const a of traffic)if(a!==b&&a.path===b.path&&a.dir===b.dir){const delta=a.p-b.p;if(delta>0)gap=min(gap,delta);else if(b.path.closed)gap=min(gap,delta+b.path.getLength());}
  const dx=x-o.position.x,dz=z-o.position.z,front=-dx*sin(h)-dz*cos(h);
  if(front>0&&abs(dx*cos(h)-dz*sin(h))<2.8&&abs(state.elevation-o.position.y)<2)gap=min(gap,front);
  for(const {pos} of peers.values()){
    const u=pos.x-o.position.x,w=pos.z-o.position.z,f=-u*sin(h)-w*cos(h);
    if(f>0&&abs(u*cos(h)-w*sin(h))<2.8&&abs(pos.y-o.position.y)<2)gap=min(gap,f);
  }
  if(b.v5)gap=min(gap,novaraSignalGap(b));
  const wanted=min(b.cruise,max(0,(gap-7)*.62));
  b.braking=wanted<b.speed-.1;
  b.speed+=clamp(wanted-b.speed,-9*dt,2.7*dt);
  b.p+=dt*b.speed;
  const wrap=b.p>b.path.getLength();
  if(wrap){if(b.path.closed)b.p%=b.path.getLength();else{b.p=0;b.wait=true;b.speed=0}}
  placeNPC(b,dt);
  if(b.wait&&Math.hypot(x-o.position.x,z-o.position.z)>32)b.wait=false;
  if(wrap&&!b.path.closed||b.wait){b.lastX=o.position.x;b.lastZ=o.position.z}
}
