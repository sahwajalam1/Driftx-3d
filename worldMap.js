// Maha uses the original Hongcity street deck, west bypass and drag strip.
// The new loop meets the west side of the bypass at (-810,-2240).
const maha=(M.cityStart&&!M.tokyo);
const zoneNames=['Hongcity','Cherry Pass','Frozen Lake','Fuji Forest'];
const zones=[],loopPoints=[],loopN=480,sector=loopN/4;
let loopSpawn=false,zoneIndex=-1;
function atLoop(i){return loopPoints[(i+loopN)%loopN]}
const landscapeURLs=['./models/cherry_mountain.glb','./models/frozen_lake.glb','./models/mount_fuji.glb','./models/snow_tree.glb','./models/waterfall_mountain.glb'];
function passHeight(u,w){
  if(u>=-860||u<=-1500||w> -2450||w< -3550)return 0;
  return 26*Math.sin(Math.PI*(u+1500)/640)**2*Math.sin(Math.PI*(w+3550)/1100)**2;
}
// Normalize the five scanned scenes once. The source transforms remain intact.
function prepareLandmark(raw,id){
  const root=raw.clone(true),v=new T.Vector3();
  root.updateMatrixWorld(true);
  if(id===3){
    // Select the tall pine from the pack, excluding the white preview floor.
    const parts=[];
    root.traverse(o=>{if(o.isMesh)parts.push(o)});
    if(parts.some(o=>o.name.startsWith('SnowTree2_')))
      for(const o of parts)if(!o.name.startsWith('SnowTree2_'))o.removeFromParent();
  }
  const b=new T.Box3().setFromObject(root,true),d=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());
  const span=Math.max(d.x,d.z,.001),pivot=new T.Group();
  root.position.sub(new T.Vector3(c.x,b.min.y,c.z));
  pivot.add(root);pivot.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material=o.material.clone();
    if(m.map)m.map.anisotropy=isMobile?1:4;
    o.receiveShadow=!isMobile;
    if(id===3){
      if(m.map&&/branch|leaf|pine/i.test(o.name)){m.side=T.DoubleSide;m.transparent=false;m.alphaTest=.43;m.depthWrite=true}
      if(m.isMeshStandardMaterial){m.roughness=.91;m.metalness=0}
    }
    if(id===1&&m.map){
      o.material=new T.MeshBasicMaterial({map:m.map,color:0xd5f2ff,side:T.DoubleSide});
    }
  });
  // Ground the original scan. Ice relief is compressed to the existing flat tyre deck.
  if(id===1){
    root.scale.y*=.003;
    root.updateMatrixWorld(true);
    const iceBounds=new T.Box3().setFromObject(root,true);
    root.position.y-=iceBounds.min.y;
    d.y=iceBounds.max.y-iceBounds.min.y;
  }
  pivot.userData.landmark=id;pivot.userData.aspect={x:d.x/span,z:d.z/span};
  pivot.userData.span=span;pivot.userData.height=d.y;
  pivot.userData.sink=0;
  return pivot;
}

// Real placements double as drone bookmarks. No gameplay colliders are added.
const sceneryViews=['Cherry','Ice lake','Fuji','Snow pine','Waterfall'].concat(M.cityStart?['Village']:[]).map(label=>({label,count:0,score:-1}));
const icePatches=[];
function markScenery(model,u,w,width,base,yaw,priority){
  const id=model.userData.landmark;
  if(id==null)return;
  const view=sceneryViews[id];
  view.count++;
  if(id===1)icePatches.push({u,w,yaw,r:width*.5,aspect:model.userData.aspect});
  const score=priority+1/(1+abs(width-100));
  if(score<=view.score)return;
  const height=id===3?width:width*model.userData.height/model.userData.span;
  Object.assign(view,{score,u,w,width,h:base+height*.41,id,yaw});
}
function tyreSurface(s){
  if(M.v5){const t=v5Surface(s.x,s.z,s.elevation);return t==="asphalt"?0:t==="snow"?2:1;}
  const u=s.x,w=s.z;
  if(onVillageRoute(u,w))return 0;
  for(const p of icePatches){
    const a=u-p.u,b=w-p.w;
    if(abs(a)>p.r+6||abs(b)>p.r+6)continue;
    const dx=(a*cos(p.yaw)-b*sin(p.yaw))/p.aspect.x,dz=(b*cos(p.yaw)+a*sin(p.yaw))/p.aspect.z;
    if(dx*dx+dz*dz<=(p.r+3)**2)return 2;
  }
  const r=Math.hypot(u,w);
  if(s.onStreet||abs(r-laneAt(Math.atan2(w,u),r))<=W+.4)return 0;
  if(M.cityStart&&((abs(u-stripX)<11&&w< -470&&w> -3350)||(u>=-800&&u<=-640&&w> -2615&&w< -2425)
    ||(abs(w+620)<10&&u>=-810&&u<=190)||(u>=-876&&u<=-808&&w>=-2255&&w<=-2148)))return 0;
  if(maha&&u< -850&&w< -1800){
    for(let i=0;i<loopPoints.length;i++){
      const a=loopPoints[i];
      if(abs(a.x-u)>32||abs(a.z-w)>32)continue;
      const b=atLoop(i+1),dx=b.x-a.x,dz=b.z-a.z;
      const t=clamp(((u-a.x)*dx+(w-a.z)*dz)/(dx*dx+dz*dz),0,1);
      if((u-a.x-t*dx)**2+(w-a.z-t*dz)**2<=121)return 0;
    }
  }
  return 1;
}
async function buildMaha(){
  // Slow mobile downloads may finish after the garage opens. Keep each placement queued.
  const [hill,lake,peak,pine,falls]=landscapeURLs.map((url,i)=>loadModelDX(url)
    .then(asset=>prepareLandmark(asset.scene,i)).catch(error=>{
      sceneryViews[i].missing=true;console.warn(url,error.message);return null;
    }));
  // Space the scenery around the outside of the circuit, never in the collision index.
  const scenic=new T.Group();world.add(scenic);
  function prop(source,u,w,width,h=0,ry=0){
    if(source?.then){source.then(o=>prop(o,u,w,width,h,ry));return}
    if(!source)return;
    const o=source.clone(true),k=width/(source.userData.landmark===3?source.userData.height:source.userData.span);
    o.scale.setScalar(k);o.rotation.y=ry;o.position.set(u,h-width*source.userData.sink,w);
    scenic.add(o);
    markScenery(source,u,w,width,o.position.y,ry,w< -800?2:1);
  }
  if(M.tokyo){
    prop(hill,390,-1460,100);prop(lake,455,-1252,105);
    prop(peak,802,-1240,181);prop(falls,568,-1310,96,0,1.7);
    for(let i=0;i<10;i++)prop(pine,344+i*13,-1312,5,0,i);
  }else if(maha){
    prop(falls,-1255,-3472,122,0,1.55);
    prop(falls,-943,-2382,127,0,1.02);
    prop(peak,-1420,-1780,395,0,.06);
    prop(hill,-1020,-2630,192,0,.28);

  }
  const rim=Math.max(105,M.r0+Math.abs(M.amp)+W+12);
  for(const [i,source] of [hill,lake,peak,falls,pine].entries()){
    const t=i*.66+.21,w=[82,94,155,63,6][i],r=rim+w*.8;
    prop(source,r*cos(t),r*sin(t),w,0,source===falls?-t:-t-1.57);
    if(!maha)prop(source,r*cos(t+pi),r*sin(t+pi),w*.8,0,pi-t);
  }
  if(!maha)return;
  const curve=new T.CatmullRomCurve3(([
    [-880,-2240],[-885,-2420],[-966,-2540],[-957,-2760],[-1090,-2940],
    [-1000,-3170],[-1070,-3410],[-1260,-3570],[-1590,-3610],[-1880,-3500],
    [-2010,-3280],[-1970,-2960],[-2050,-2700],[-1890,-2450],[-1790,-2250],
    [-1500,-2050],[-1200,-2020],[-975,-2050]
  ]).map(([u,w])=>new T.Vector3(u,0,w)),true,'catmullrom',.45);
  curve.arcLengthDivisions=loopN*4;
  for(let i=0;i<loopN;i++){
    const p=curve.getPointAt(i/loopN),t=curve.getTangentAt(i/loopN);
    loopPoints.push({x:p.x,z:p.z,nx:-t.z,nz:t.x,yaw:Math.atan2(-t.x,-t.z)});
  }
  const root=new T.Group();world.add(root);
  streetRect(root,-842,-2240,67,28,.004);
  streetRect(root,-843,-2189,47,80,.005);
  terrainTile(root,-1716,-2740,1800,2100,(x,z)=>passHeight(x,z)-.52);
  lakeLink(root,[[-1979,-3040],[-1944,-3046],[-1917,-3070],[-1897,-3090]]);
  let seed=417;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Bake model transforms into instance matrices; preserve one shared geometry per part.
  function scatter(group,model,rows){
    if(model?.then){model.then(o=>scatter(group,o,rows));return}
    if(!model||!rows.length)return;
    const coords=rows.map(([x,z,width,angle,mode])=>{
      const y=passHeight(x,z);
      markScenery(model,x,z,width,y,angle,3);
      return [x,y,z,angle,mode===true||mode==='ice'?width*model.userData.height/model.userData.span:width];
    });
    originalRows(group,model,coords,model===mapsDX.fence);
  }
  for(let zone=0;zone<4;zone++){
    const group=new T.Group();group.name=zoneNames[zone];root.add(group);zones.push(group);
    const start=[420,60,180,300][zone],trees=[],fences=[];
    roadArc(group,start,120);
    for(let k=0;k<120;k++){
      const p=atLoop(start+k);
      if(Math.abs(p.z+2240)<63&&p.x> -965)continue;
      for(const s of [-1,1]){
        const d=(16+rand()*9)*s;
        if(zone===1||zone===3){
          if(!isMobile||k%3===0||zone===3)trees.push([p.x+p.nx*d,p.z+p.nz*d,5+rand()*5,rand()*6.28]);

        }
        if((zone===0||zone===1)&&k%2===0)fences.push([p.x+p.nx*s*12,p.z+p.nz*s*12,7,p.yaw+Math.PI/2,'rail']);
      }
    }
    scatter(group,zone===3?pine:mapsDX.tree,trees,zone===1);
    scatter(group,mapsDX.fence,fences);
    if(zone===1){
      scatter(group,hill,[[-1260,-3080,270,.2,true],[-1175,-3700,213,1.38,true],[-1460,-3780,330,2,true]]);
    }
    if(zone===2){
      scatter(group,peak,[[-2120,-3120,173,.1,true],[-1900,-3690,220,.04,true]]);
      scatter(group,pine,Array.from({length:84},(_,i)=>[-2077+rand()*29,-3420+i*6.6,7+rand()*7,rand()*6]));
      scatter(group,lake,[[-1826,-3100,369,.025,'ice'],[-1860,-2815,186,.1,'ice']]);
      scatter(group,pine,Array.from({length:36},(_,i)=>[-2150+rand()*55,-3400+i*18,6+rand()*6,rand()*6]));
    }
    if(zone===3){
      scatter(group,peak,[[-1510,-2550,625,.05,true],[-1530,-1910,166,.06,true]]);
      scatter(group,pine,Array.from({length:280},(_,i)=>{
        const p=atLoop(300+Math.floor(i*120/280)),d=(i%2?1:-1)*(28+rand()*47);
        return [p.x+p.nx*d,p.z+p.nz*d,7+rand()*11,rand()*6]
      }));
    }
  }
  // Keep the peak visible through distance fog without changing the driving camera far plane.
  root.name='Maha highway';
}
const climate=[0x7c858e,0xd1a2ae,0xa7c3d5,0xd3dce5].map(c=>new T.Color(c));
function streamMaha(dt){
  if(!zones.length)return;
  const active=playing&&!D.mode;
  zones[0].parent.visible=active;
  if(!active){zoneIndex=-1;return;}
  const u=cam>=3?camera.position.x:car.position.x,w=cam>=3?camera.position.z:car.position.z;
  let near=Infinity,id=0;
  if(u< -830)for(let i=0;i<loopN;i+=4){
    const p=loopPoints[i],d=(p.x-u)**2+(p.z-w)**2;
    if(d<near){near=d;id=Math.floor((i+sector/2)/sector)%4}
  }
  if(id!==zoneIndex){
    zoneIndex=id;
    $("mapCaption").textContent=zoneNames[id]+" · Maha";
    for(let i=0;i<4;i++)zones[i].visible=Math.abs(i-id)!==2;
  }
  if(district)district.visible=u> -635&&w< -24&&w> -1700;
  const k=1-Math.exp(-dt*1.9);
  // Elevation also drives the camera ground sample on the mountain.
  if(camera.far<450&&id===3&&isMobile&&save.q!==1){camera.far=455;camera.updateProjectionMatrix()}
  else if(camera.far===455&&id!==3&&isMobile){camera.far=[215,150,320][save.q]-pressure*18;camera.updateProjectionMatrix()}
  scene.fog.color.lerp(climate[id],k);
  scene.fog.density+=(([.0065,.0043,.0036,.003])[id]-scene.fog.density)*k;
}
function mahaRadar(c){
  const g=c.getContext('2d');g.setTransform(c.width/260,0,0,c.height/260,0,0);g.clearRect(0,0,260,260);
  g.save();g.translate(130,130);g.scale(.145,.145);g.translate(1440,2810);
  g.lineWidth=27;g.lineJoin='round';
  for(let j=0;j<4;j++){
    g.strokeStyle=['#ffcc75','#f297b5','#7ecdf4','#ecf5ff'][j];g.beginPath();
    for(let i=0;i<=120;i++){const p=atLoop(j*120-60+i);g.lineTo(p.x,p.z)}g.stroke();
  }
  g.strokeStyle='#acb5c1';g.beginPath();g.moveTo(-880,-2240);g.lineTo(-810,-2240);g.lineTo(-810,-1880);g.stroke();
  g.translate(x,z);g.rotate(yaw);g.fillStyle='#acff49';g.beginPath();g.moveTo(0,-55);g.lineTo(36,40);g.lineTo(-36,40);g.fill();g.restore();
}

function roadArc(parent,start,n){
  return street(parent,n,(t,d)=>{
    const f=t*n,i=Math.floor(f),a=atLoop(start+i),b=atLoop(start+i+1);
    const u=T.MathUtils.lerp(a.x+d*a.nx,b.x+d*b.nx,f-i);
    const w=T.MathUtils.lerp(a.z+d*a.nz,b.z+d*b.nz,f-i);
    return [u,passHeight(u,w)+.005,w];
  },11);
}
function lakeLink(parent,path,level=.023){
  const curve=new T.CatmullRomCurve3(path.map(([x,z])=>new T.Vector3(x,0,z)),false,'catmullrom',.34);
  curve.arcLengthDivisions=800;
  const n=Math.ceil(curve.getLength()/8),samples=[];
  for(let i=0;i<=n;i++){
    const p=curve.getPointAt(i/n),v=curve.getTangentAt(i/n);
    samples.push({x:p.x,z:p.z,nx:-v.z,nz:v.x});
  }
  street(parent,n,(t,d)=>{
    const f=t*n,i=Math.floor(f),a=samples[i],b=samples[i+1]||a;
    const u=T.MathUtils.lerp(a.x+d*a.nx,b.x+d*b.nx,f-i),w=T.MathUtils.lerp(a.z+d*a.nz,b.z+d*b.nz,f-i);
    return [u,passHeight(u,w)+level,w];
  },7);
}
