// Original expressway in metres, offset from the Alpine circuit.
const tokyoSectors=[];
let lastSector='';
function openNorthExit(mesh){
  // The source has a backdrop across the far end. Trim the same faces for
  // graphics and collision indexing, leaving the roadway intact.
  const g=mesh.geometry,idx=g.index,p=g.attributes.position;
  if(!idx)return;
  g.computeBoundingBox();
  const bounds=g.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
  if(bounds.min.z> -2335||bounds.min.x> -799||bounds.max.x< -821)return;
  const out=[],pt=new T.Vector3();
  for(let i=0;i<idx.count;i+=3){
    let l=Infinity,r=-Infinity,n=Infinity,h=-Infinity;
    for(let j=0;j<3;j++){
      pt.fromBufferAttribute(p,idx.getX(i+j)).applyMatrix4(mesh.matrixWorld);
      l=min(l,pt.x);r=max(r,pt.x);n=min(n,pt.z);h=max(h,pt.y);
    }
    if(h>.48&&n< -2335&&r> -821&&l< -799)continue;
    out.push(idx.getX(i),idx.getX(i+1),idx.getX(i+2));
  }
  if(out.length!==idx.count)g.setIndex(out);
}
async function loadTokyo(){
  const gltf=await loadModelDX(modelPaths.tokyo);
  district=gltf.scene;district.name='Tokyo';district.position.z=-1500;
  world.add(district);district.updateMatrixWorld(true);
  const surfaces=new Map();
  district.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.matrixAutoUpdate=false;openNorthExit(mesh);
    const m=mesh.material,id=gltf.parser.associations.get(m)?.materials;
    const road=id===6||id===43||id===1318||id===1307;
    if(m.map)m.map.anisotropy=isMobile?1:min(4,renderer.capabilities.getMaxAnisotropy());
    // Cutout signs and foliage contain large invisible areas inside their triangles.
    if(!m.transparent && !m.alphaTest && !/cutout/i.test(m.name)) indexStreet(mesh,true,road);
    if(tokyoLeafIds.has(id))cityCanopy(m);
    if(road){
      if(!surfaces.has(m))surfaces.set(m,asphaltDX(m.map));
      mesh.material=surfaces.get(m);mesh.receiveShadow=true;
    }
    mesh.geometry.computeBoundingBox();
    const b=mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    tokyoSectors.push({mesh,b});
  });
  if(!Number.isFinite(deckRay(300,-1355,22.2,1)))throw Error("Tokyo start road missing");
}
function tokyoView(px,pz,range){
  const key=Math.floor(px/8)+','+Math.floor(pz/8)+','+range;
  if(key===lastSector)return;
  lastSector=key;
  const r=range?Math.min(range,205):485;
  for(const {mesh,b} of tokyoSectors)
    mesh.visible=px+r>=b.min.x&&px-r<=b.max.x&&pz+r>=b.min.z&&pz-r<=b.max.z;
}
// Overview polylines in source coordinates. In play, follow the car at a closer scale.
function tokyoRadar(c){
  const ctx=c.getContext('2d'),live=c===$('radar'),scale=live?.32:.087;
  ctx.setTransform(c.width/260,0,0,c.height/260,0,0);ctx.clearRect(0,0,260,260);
  ctx.save();ctx.translate(130,130);ctx.scale(scale,scale);
  ctx.translate(live?-x:-40,live?-z-1500:120);
  ctx.lineWidth=(live?4:3)/scale;ctx.strokeStyle='#f7c780';ctx.lineJoin='round';
  for(const line of [
    [[-830,-900],[-760,-410],[-745,-325],[-562,-235],[-490,-145],[-485,7],[-402,176],[-400,520],[-223,421],[-148,391],[0,204],[112,167],[201,165],[400,129],[592,100],[710,-12],[797,-54],[889,-20],[955,87],[954,316],[906,414],[787,455],[682,414],[590,320],[581,-130],[514,-259],[515,-570]],
    [[-1120,-393],[-748,-326],[-220,-488],[580,-501],[818,-475],[1190,-485],[1320,-540]],
    [[795,-475],[795,-54]],[[759,448],[953,607]],[[-402,523],[-439,604]]
  ]){
    ctx.beginPath();for(const [u,w] of line)ctx.lineTo(u,w);ctx.stroke();
  }
  ctx.restore();
  if(live){
    ctx.save();ctx.translate(130,130);ctx.rotate(yaw);ctx.fillStyle='#ceff48';
    ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(9,10);ctx.lineTo(0,6);ctx.lineTo(-9,10);ctx.closePath();ctx.fill();ctx.restore();
  }else{ctx.fillStyle='#e9f1ff';ctx.font='bold 14px Arial';ctx.textAlign='center';ctx.fillText('TOKYO',130,37)}
}

// Measured Tokyo eastbound deck centre. Feed the existing assist only on these bends.
// Project onto a local segment and look ahead along its arc, never teleport the car.
const eastGuide=[
 [455,-1381.3],[515,-1391.4],[550,-1397],[575,-1400.2],[595,-1402.1],
 [605,-1402],[615,-1400.4],[625,-1396.4],[635,-1390],[645,-1382.5],
 [655,-1373],[665,-1361],[672,-1349],[675.5,-1336],[676,-1320],
 [676,-1130],[677,-1110],[682,-1090],[690,-1070],[704,-1050],[727,-1030],
 [744,-1021],[767,-1013],[782,-1010],[799,-1009],[816,-1010],[831,-1013],
 [853,-1021],[871,-1030],[893,-1050],[907,-1070],[916,-1090],[920,-1110],
 [921,-1130],[921,-1360]
];
function eastAssist(){
  if(x<455||x>935||z< -1415||z> -990||abs(state.elevation-23)>1.25)return 0;
  const path=eastGuide;
  let best=8*8,near=-1,px,pz,sign;
  for(let i=0;i<path.length-1;i++){
    const a=path[i],b=path[i+1],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);
    const u=a[0]+dx*t,w=a[1]+dz*t,d=(u-x)**2+(w-z)**2;
    if(d>=best)continue;
    const dot=(-sin(yaw)*dx-cos(yaw)*dz)/Math.hypot(dx,dz);
    if(abs(dot)<.64)continue;
    best=d;px=u;pz=w;near=i;sign=dot>0?1:-1;
  }
  if(near<0)return 0;
  let remaining=clamp(10+v*.215,13,33);
  for(let j=near+(sign>0?1:0);j>=0&&j<path.length;j+=sign){
    const dx=path[j][0]-px,dz=path[j][1]-pz,l=Math.hypot(dx,dz);
    if(l>=remaining){
      const u=px+dx*remaining/l-x,w=pz+dz*remaining/l-z;
      return clamp(2*v*(sin(yaw)*w-cos(yaw)*u)/max(1,u*u+w*w),-2.15,2.15);
    }
    remaining-=l;px=path[j][0];pz=path[j][1];
  }
  return 0;
}
