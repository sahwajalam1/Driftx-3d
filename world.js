// Each split shares its endpoints and tangents with the through road.
// Rendering, route guidance, radar and the barriers all use the same profiles.
function forkOffset(m,a){
  if(!m.forks)return 0;
  const p=((-a%(2*pi))+2*pi)%(2*pi);
  for(const [start,end,span] of m.forks){
    if(p>start&&p<end)return span*sin(pi*(p-start)/(end-start))**2;
  }
  return 0;
}
function laneAt(a,r){
  const base=radius(a),off=forkOffset(M,a);
  return off&&abs(r-base-off)<abs(r-base)?base+off:base;
}
function laneSlope(a,center){
  const main=-bend*sin(M.n*a);
  return abs(center-radius(a))<.001?main:main+(forkOffset(M,a+.001)-forkOffset(M,a-.001))*500;
}
// Alpine Junction connects to the north end of Hongcity at street level.
const hasDistrict=DXPlay.mapIndex===12||DXPlay.mapIndex===14||DXPlay.mapIndex===15;
let district=null;
function cityRoute(){
  return new T.CatmullRomCurve3([[253,-180],[225,-210],[201,-250],[191,-338],[170,-439],[142,-510],[117,-570],[104,-600],[81,-650],[78,-683],[82,-717]].map(([x,z])=>new T.Vector3(x,0,z)));
}
function buildLink(){
  const path=cityRoute();
  street(world,78,(f,d)=>{
    const t=.65*f,p=path.getPoint(t),q=path.getTangent(t);
    return [p.x-q.z*d,.035,p.z+q.x*d];
  },9);
}
// Extract only actual tall faces crossing the car at street level. Open
// doorways and overhead bridges do not turn into large solid mesh boxes.
function sliceWalls(mesh){
  const g=mesh.geometry,index=g.index,pos=g.attributes.position;
  const points=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  const cut=1.12;
  for(let i=0;i<(index?index.count:pos.count);i+=3){
    for(let j=0;j<3;j++)points[j].fromBufferAttribute(pos,index?index.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld);
    const [a,b,c]=points;
    if(min(a.y,b.y,c.y)>cut)continue;
    const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
    const det=ux*vz-uz*vx;
    if(max(a.y,b.y,c.y)<cut)continue;
    if(abs(det)>.45*Math.hypot(uy*vz-uz*vy,ux*vy-uy*vx))continue;
    let first=null;
    for(let j=0;j<3;j++){
      const from=points[j],to=points[(j+1)%3];
      if((from.y<cut)===(to.y<cut))continue;
      const f=(cut-from.y)/(to.y-from.y);
      const px=from.x+(to.x-from.x)*f,pz=from.z+(to.z-from.z)*f;
      if(first)walls.segment(first[0],first[1],px,pz);
      else first=[px,pz];
    }
  }
}
async function loadDistrict(){
  if(M.tokyo)return loadTokyo();
  const model=await loadModelDX('./models/Hongcity.glb');
  district=new T.Group();district.name='Hongcity';
  district.scale.setScalar(100);district.rotation.y=pi;
  district.position.set(170,-5.95,-1100);district.add(model.scene);
  world.add(district);district.updateMatrixWorld(true);
  district.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const m=mesh.material;
    // Exclude the source scene's barricade props, arrows and distant billboards.
    const matIndex=model.parser.associations.get(m)?.materials;
    if(matIndex<18||/^(prop|chevron|backdrop)/i.test(mesh.name)){mesh.visible=false;return}
    if(m.map)m.map.anisotropy=isMobile?1:min(4,renderer.capabilities.getMaxAnisotropy());
    mesh.material=new T.MeshBasicMaterial({map:m.map,color:m.color,vertexColors:!!mesh.geometry.attributes.color,
      side:T.DoubleSide,alphaTest:m.alphaTest,transparent:m.transparent,opacity:m.opacity});
    const id=matIndex??(Number(m.name.split('_').pop())+2);
    if(id===57)cityCanopy(mesh.material);
    const asphalt=roadMaterials.has(id);
    if(!m.transparent)indexStreet(mesh,asphalt,asphalt);
    prepareCityBatch(mesh);
    if(asphalt){mesh.material=asphaltDX(m.map);mesh.receiveShadow=true}
    m.dispose();
  });
  buildLink();
}

// Cull only render indices. The physics grid always retains every original face.
const cityBatches=[];
let cityViewKey='';
function prepareCityBatch(mesh){
  if(!window.DXMobile.touch)return;
  const g=mesh.geometry,idx=g.index;
  if(!idx||idx.count<300)return;
  const p=g.attributes.position,pt=new T.Vector3(),cells=new Map();
  const src=idx.array;
  for(let i=0;i<src.length;i+=3){
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(let j=i;j<i+3;j++){
      pt.fromBufferAttribute(p,src[j]).applyMatrix4(mesh.matrixWorld);
      x0=Math.min(x0,pt.x);x1=Math.max(x1,pt.x);
      z0=Math.min(z0,pt.z);z1=Math.max(z1,pt.z);
    }
    const key=Math.floor((x0+x1)/160)*65536+Math.floor((z0+z1)/160);
    if(!cells.has(key))cells.set(key,{ids:[],left:x0,right:x1,near:z0,far:z1});
    const b=cells.get(key);
    b.left=Math.min(b.left,x0);b.right=Math.max(b.right,x1);
    b.near=Math.min(b.near,z0);b.far=Math.max(b.far,z1);
    b.ids.push(src[i],src[i+1],src[i+2]);
  }
  const bins=Array.from(cells.values());
  for(const b of bins)b.ids=new src.constructor(b.ids);
  const active=new T.BufferAttribute(new src.constructor(src.length),1).setUsage(T.DynamicDrawUsage);
  cityBatches.push({g,idx,active,bins});
}
function cityView(px,pz,range){
  if(typeof tokyoView==="function"&&M.tokyo)return tokyoView(px,pz,range);
  if(!cityBatches.length)return;
  const cx=Math.round(px/40)*40,cz=Math.round(pz/40)*40;
  const key=range?cx+','+cz+','+range:'full';
  if(key===cityViewKey)return;
  cityViewKey=key;
  for(const {g,idx,active,bins} of cityBatches){
    if(!range){g.setIndex(idx);g.setDrawRange(0,idx.count);continue}
    let count=0,changed=g.index!==active;
    for(const b of bins){
      const dx=Math.max(b.left-cx,0,cx-b.right),dz=Math.max(b.near-cz,0,cz-b.far);
      const show=dx*dx+dz*dz<=range*range;
      if(b.show!==show){b.show=show;changed=true}
    }
    if(!changed)continue;
    for(const b of bins)if(b.show){active.array.set(b.ids,count);count+=b.ids.length}
    if(count){active.clearUpdateRanges();active.addUpdateRange(0,count);active.needsUpdate=true}
    g.setIndex(active);g.setDrawRange(0,count);
  }
}
