function installCity(){
  const proto=M.objects,colors=new Map(),tmp=new T.Object3D();
  const city=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const terrainMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const track=world.children[1],geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(proto.Track[0].flat(),3));
  geo.setIndex(proto.Track[1].flatMap(f=>f.slice(0,3)));geo.computeVertexNormals();
  track.geometry.dispose();track.geometry=geo;
  for(const [name,[verts,faces,transforms]] of Object.entries(proto)){
    if(name==='Track')continue;
    const g=new T.BufferGeometry(),pos=[],col=[];
    for(const [a,b,c,color] of faces){
      if(!colors.has(color)){
        const bright=/^(00dbff|ff2776|ffaf35|69aaff|00ffac|cc63ff|44ceff|ffbf55|ffd288)$/.test(color);
        colors.set(color,new T.Color('#'+color).multiplyScalar(bright?1.3:1).toArray());
      }
      pos.push(...verts[a],...verts[b],...verts[c]);
      for(let i=0;i<3;i++)col.push(...colors.get(color));
    }
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
    g.computeVertexNormals();
    // Group linked Blender instances into sectors for frustum culling.
    const batches=new Map();
    for(const t of transforms){
      const sector=Math.floor((Math.atan2(t[2],t[0])+pi)*6/pi);
      if(!batches.has(sector))batches.set(sector,[]);
      batches.get(sector).push(t);
    }
    for(const items of batches.values()){
      const mesh=new T.InstancedMesh(g,DXPlay.mapIndex===9?city:terrainMat,items.length);
      mesh.name=name;
      items.forEach(([x,y,z,ry,w,h,d],i)=>{
        if(name.startsWith('Tower')){
          if(!g.boundingBox)g.computeBoundingBox();
          const sz=g.boundingBox.getSize(new T.Vector3());
          walls.insert(boxAt(x,z,ry,sz.x*w*.47,sz.z*d*.47));
        }
        tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,ry,0);tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix)
      });
      mesh.userData.scenery=true;world.add(mesh);
    }
  }
  if(!ridge)for(let side of [-1,1])ribbon(side*W,side*(W+380),-.08,-.22,fields?0x68873d:0x242842);
  if(ridge)for(let side of [-1,1]){
    ribbon(side*W,side*(W+140),-.075,-.16,0xd1e3ef);
    ribbon(side*(W+140),side*(W+210),-.16,-21,0x9aafc1);
  }
}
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
function installPass(){
  const pos=[],rgb=[],canyon=M.name==='Copper Divide';
  const color=new T.Color();
  function point(p,d,h){
    const r=radius(-p)+d;
    return [r*cos(p),h,-r*sin(p)];
  }
  function quad(a,b,c,d,tint){
    color.setHex(tint);
    for(const v of [a,b,c,a,c,d]){pos.push(...v);rgb.push(color.r,color.g,color.b)}
  }
  function strip(p,q,l,r,h,tint,u=l,v=r){
    quad(point(p,l,h),point(p,r,h),point(q,v,h),point(q,u,h),tint);
  }
  for(const [start,end,span] of M.forks){
    for(let i=0;i<180;i++){
      const p=start+(end-start)*i/180,q=p+(end-start)/180;
      const l=forkOffset(M,-p),r=forkOffset(M,-q);
      strip(p,q,l-W,l+W,.024,0x393f48,r-W,r+W);
      if(i%6<3)strip(p,q,l-.14,l+.14,.045,0xffce70,r-.14,r+.14);
      for(const side of [-1,1]){
        const e=side*(W-.55);
        if(abs(l+e)>W)strip(p,q,l+e-.18,l+e+.18,.046,0x79dffd,r+e-.18,r+e+.18);
      }
    }
  }
  // Hollow rock mass with an arched bore, lit ribs and open portals.
  const rock=canyon?[0x864334,0xb26842,0x613629]:[0x454b53,0x59616b,0x353d43];
  for(const [start,end] of M.tunnels){
    function section(i){
      const t=i/64,p=start+(end-start)*t;
      const profile=[[-W,-.2],[-W,6],[-W*.73,9],[0,10],[W*.73,9],[W,6],[W,-.2]];
      const outer=[[-W-36,-.2],[-W-16,15],[-W-5,24+5*sin(i*.22)],[5*sin(i*.25),30+22*sin(pi*t)+4*cos(i*.49)],[W+7,24+4*cos(i*.32)],[W+21,13],[W+40,-.2]];
      return {p,inner:profile.map(([d,h])=>point(p,d,h)),outer:outer.map(([d,h])=>point(p,d,h))};
    }
    for(let i=0;i<64;i++){
      const A=section(i),B=section(i+1);
      for(let j=0;j<6;j++){
        quad(A.inner[j],A.inner[j+1],B.inner[j+1],B.inner[j],i%8===0?0x52606b:0x1b2530);
        quad(A.outer[j],A.outer[j+1],B.outer[j+1],B.outer[j],rock[(j+Math.floor(i/5))%3]);
        for(const S of i===0?[A]:i===63?[B]:[])
          quad(S.inner[j],S.inner[j+1],S.outer[j+1],S.outer[j],rock[j%3]);
      }
      strip(A.p,B.p,-W,W,.028,0x252c36);
      if(i%4<2)strip(A.p,B.p,-.14,.14,.042,0xfacc86);
      for(const side of [-1,1]){
        const x=side*(W-.1);
        quad(point(A.p,x,1),point(A.p,x,1.19),point(B.p,x,1.19),point(B.p,x,1),0x61d7ff);
        if(i%4!==3)strip(A.p,B.p,side*5,side*5.5,9.23,0xffe6b7);
        strip(A.p,B.p,x*.86,x*.88,.045,0xeeeeee);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  const passMesh=add(world,g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
  passMesh.updateMatrixWorld(true);sliceWalls(passMesh);
  const trees=[],hills=[];
  for(let i=0;i<580;i++){
    const p=i*2*pi/580,side=i%2?1:-1,off=forkOffset(M,-p);
    const d=side*(W+6+rand()*36)+ (off*side>0?off:0);
    const h=3+rand()*8;
    const [x,y,z]=point(p,d,h*.5-.2);
    if(hasDistrict&&z< -185&&abs(x-190)<48)continue;
    trees.push([x,y,z,h*.24,h,h*.24,p]);
    if(i%5===0){
      const size=22+rand()*55;
      const [u,v,w]=point(p,side*(125+rand()*39),size*.48);
      if(hasDistrict&&w< -250&&abs(u-190)<78)continue;
      hills.push([u,v,w,32,size,32,p]);
    }
  }
  for(const [items,tint] of [[trees,canyon?0x975036:0x244837],[hills,rock[1]]]){
    const mesh=new T.InstancedMesh(new T.ConeGeometry(1,1,7),new T.MeshLambertMaterial({color:tint,flatShading:true}),items.length);
    const obj=new T.Object3D();
    items.forEach(([x,y,z,w,h,d,a],i)=>{obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.y=a;obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix)});
    world.add(mesh);
  }
}

// Alpine Junction connects to the north end of Hongcity at street level.
const hasDistrict=DXPlay.mapIndex===12||DXPlay.mapIndex===14||DXPlay.mapIndex===15;
let district=null;
function cityRoute(){
  return new T.CatmullRomCurve3([[253,-180],[225,-210],[201,-250],[191,-338],[170,-439],[142,-510],[117,-570],[104,-600],[81,-650],[78,-683],[82,-717]].map(([x,z])=>new T.Vector3(x,0,z)));
}
function buildLink(){
  const path=cityRoute(),vertices=[],colors=[];
  function point(t,d,h){
    const p=path.getPoint(t),q=path.getTangent(t);
    return [p.x-q.z*d,h,p.z+q.x*d];
  }
  function strip(a,b,l,r,h,color){
    const c=new T.Color(color);
    for(const [t,d] of [[a,l],[a,r],[b,l],[b,l],[a,r],[b,r]]){
      vertices.push(...point(t,d,h));colors.push(c.r,c.g,c.b);
    }
  }
  for(let i=0;i<120;i++){
    const a=i/120,b=(i+1)/120;
    if(i<78){
      strip(a,b,-9,9,.035,0x343c45);
      if(i%3!==0)strip(a,b,-.12,.12,.05,0xf8bc68);
      for(const s of [-1,1])strip(a,b,s*8,s*8.24,.05,0x8fe6ff);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  add(world,g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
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
    const asphalt=roadMaterials.has(id);
    if(!m.transparent)indexStreet(mesh,asphalt,asphalt);
    prepareCityBatch(mesh);
    if(asphalt){mesh.material=asphaltDX(m.map);mesh.receiveShadow=true}
    m.dispose();
  });
  // Asphalt infill for open seams between the imported street sections.
  const infill=add(world,new T.PlaneGeometry(1170,960,16,16),flat(0x353941),170,-.025,-960);
  infill.rotation.x=-pi/2;
  carveUnderpass(world.children[0]);carveUnderpass(infill);cutGround();
  world.children[0].updateMatrixWorld(true);prepareCityBatch(world.children[0]);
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
