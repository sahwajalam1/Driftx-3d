// World-space vertical ray queries. Keep overlapping triangles on distinct decks.
const pavement=new Map(),facades=new Map(),roadMaterials=new Set([28,31,44,47,48,49,50,66,73,82]);
const cellKey=(x,z)=>Math.floor(x/12)*65536+Math.floor(z/12);
function binTriangle(map,t,a,b,c,pad){
  for(let i=Math.floor((min(a.x,b.x,c.x)-pad)/12);i<=Math.floor((max(a.x,b.x,c.x)+pad)/12);i++)
    for(let j=Math.floor((min(a.z,b.z,c.z)-pad)/12);j<=Math.floor((max(a.z,b.z,c.z)+pad)/12);j++){
      const k=i*65536+j;
      if(!map.has(k))map.set(k,[]);
      map.get(k).push(t);
    }
}
function indexStreet(mesh,road){
  const {index,attributes:{position:pos}}=mesh.geometry;
  const pts=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  for(let i=0;i<(index?index.count:pos.count);i+=3){
    for(let j=0;j<3;j++)pts[j].fromBufferAttribute(pos,index?index.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld);
    const [a,b,c]=pts,lo=min(a.y,b.y,c.y),hi=max(a.y,b.y,c.y);
    if(lo>51||hi< -14)continue;
    const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
    const det=ux*vz-uz*vx,side=Math.hypot(uy*vz-uz*vy,ux*vy-uy*vx);
    if(det<-.00001&&side<abs(det)*.62&&(road||lo>-.4&&hi<.48)){
      binTriangle(pavement,{x:a.x,y:a.y,z:a.z,ux,uy,uz,vx,vy,vz,inv:1/det},a,b,c,0);
    }else if(hi-lo>.18&&abs(det)<side*.48){
      binTriangle(facades,{lo,hi,pts:pts.map(p=>p.clone())},a,b,c,3);
    }
  }
}
function deckRay(x,z,y,limit=.48){
  const batch=pavement.get(cellKey(x,z));
  let best=NaN,dist=limit;
  if(batch)for(const t of batch){
    const dx=x-t.x,dz=z-t.z;
    const a=(dx*t.vz-dz*t.vx)*t.inv,b=(dz*t.ux-dx*t.uz)*t.inv;
    if(a<-.0001||b<-.0001||a+b>1.0001)continue;
    const hit=t.y+a*t.uy+b*t.vy,d=abs(hit-y);
    if(d<=dist){dist=d;best=hit}
  }
  return best;
}
function surfaceY(x,z,y=0,range=.55){
  if(ridge)return DXPlay.altitude(Math.atan2(z,x));
  if(z>-455||!hasDistrict)return 0;
  const h=deckRay(x,z,y,range);
  return Number.isFinite(h)?h:abs(y)>.52?y:0;
}
function slope(obj,yaw){
  if(!ridge&&(!hasDistrict||obj.position.z>-455))return;
  const {x,z,y}=obj.position,s=sin(yaw),c=cos(yaw);
  const wheel=(u,w)=>surfaceY(x+u*c+w*s,z-u*s+w*c,y,1.05);
  const fl=wheel(-.81,-1.42),fr=wheel(.81,-1.42),rl=wheel(-.81,1.42),rr=wheel(.81,1.42);
  obj.rotation.order="YXZ";
  obj.rotation.x=Math.atan((fl+fr-rl-rr)/5.68);
  obj.rotation.z=Math.atan((fr+rr-fl-rl)/3.24);
  if(!ridge)obj.position.y=max(y,(fl+fr+rl+rr)*.25)+.012;
}
function followDeck(){
  if(!hasDistrict||z>-455){state.elevation=surfaceY(x,z);return}
  const y=state.elevation;
  let h=deckRay(x,z,y,.48);
  // A seam under the chassis may still have support on both axles.
  if(!Number.isFinite(h)&&abs(y)>.04){
    const s=sin(yaw),c=cos(yaw);
    const sample=(u,w)=>deckRay(x+u*c+w*s,z-u*s+w*c,y,1.35);
    const fl=sample(-.81,-1.42),fr=sample(.81,-1.42),rl=sample(-.81,1.42),rr=sample(.81,1.42);
    const front=Number.isFinite(fl+fr)?(fl+fr)/2:Number.isFinite(fl)?fl:fr;
    const rear=Number.isFinite(rl+rr)?(rl+rr)/2:Number.isFinite(rl)?rl:rr;
    if(abs((front+rear)/2-y)<.48)h=(front+rear)/2;
  }
  if(Number.isFinite(h)){
    state.elevation=h;
    state.supportX=x;state.supportZ=z;
  }else if(abs(y)<.48){
    state.elevation=0;state.supportX=x;state.supportZ=z;
  }else if(Math.hypot(x-state.supportX,z-state.supportZ)>1.2){
    // Let tyres bridge small cracks, then stop at the last supported position.
    x=state.supportX;z=state.supportZ;
    v*= -.12;impact.vx=impact.vz=0;state.contact=true;state.hit=1;
    challenge.collide();
  }
}
function cityWalls(){
  if(!hasDistrict||z>-455)return;
  const faces=facades.get(cellKey(x,z));
  if(!faces)return;
  const cut=state.elevation+.91;
  for(const t of faces){
    if(t.lo>cut||t.hi<cut)continue;
    let ax,az;
    for(let j=0;j<3;j++){
      const a=t.pts[j],b=t.pts[(j+1)%3];
      if((a.y<cut)===(b.y<cut))continue;
      const f=(cut-a.y)/(b.y-a.y),u=a.x+(b.x-a.x)*f,w=a.z+(b.z-a.z)*f;
      if(ax===undefined){ax=u;az=w;continue}
      if(x<min(u,ax)-3||x>max(u,ax)+3||z<min(w,az)-3||z>max(w,az)+3)break;
      const len=Math.hypot(u-ax,w-az);
      if(len>.01)resolveContact(boxAt((ax+u)*.5,(az+w)*.5,Math.atan2(u-ax,w-az),.035,len*.5));
      break;
    }
  }
}
// Excavate the ground under the descending tunnel. Leave the imported deck intact.
function carveUnderpass(mesh){
  const p=mesh.geometry.attributes.position;
  // Snap the nearest grid lines to the same rectangle on both planes.
  const dx=mesh.geometry.parameters.width/mesh.geometry.parameters.widthSegments;
  const dz=mesh.geometry.parameters.height/mesh.geometry.parameters.heightSegments;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)+mesh.position.x,z=mesh.position.z-p.getY(i);
    for(const edge of [130,490])if(abs(x-edge)<dx/2)p.setX(i,edge-mesh.position.x);
    for(const edge of [-875,-635])if(abs(z-edge)<dz/2)p.setY(i,mesh.position.z-edge);
  }
  const src=mesh.geometry.index.array,ids=[];
  for(let i=0;i<src.length;i+=3){
    let x=0,z=0;
    for(let j=0;j<3;j++){x+=p.getX(src[i+j]);z-=p.getY(src[i+j])}
    x=x/3+mesh.position.x;z=z/3+mesh.position.z;
    if(x>130&&x<490&&z< -635&&z> -875)continue;
    ids.push(src[i],src[i+1],src[i+2]);
  }
  mesh.geometry.setIndex(ids);
}
function cutGround(){
  const g=new T.PlaneGeometry(360,240,120,80).rotateX(-pi/2),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=310+p.getX(i),z=-755+p.getZ(i);
    let y=-.025;
    for(let a=-3;a<=3;a+=3)for(let b=-3;b<=3;b+=3){
      const h=deckRay(x+a,z+b,-7,7.2);
      if(Number.isFinite(h))y=min(y,h-.38);
    }
    p.setY(i,y);
  }
  add(world,g,flat(0x353941),310,0,-755);
}

// Shared shader state for the city asphalt. Reuse the filtered HDR panorama
// for specular reflections instead of drawing the whole city a second time.
const wetUniforms={dxWater:{value:0},dxTime:{value:0},dxCarPos:{value:new T.Vector3()},dxRear:{value:new T.Vector3()},dxBrake:{value:0}};
function roadFinish(base){
  const road=new T.MeshStandardMaterial({
    map:base.map,color:base.color,vertexColors:base.vertexColors,side:T.DoubleSide,
    roughness:.88,metalness:.02,envMapIntensity:.35,alphaTest:base.alphaTest
  });
  road.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,wetUniforms);
    shader.vertexShader='varying vec3 dxPos;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n dxPos=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 dxPos; uniform vec3 dxCarPos, dxRear; uniform float dxWater,dxTime,dxBrake;\n'+shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      vec2 dxUV=dxPos.xz;
      float dxPool=.5+.25*sin(dot(dxUV,vec2(.71,.42)))+.25*sin(dot(dxUV,vec2(-.52,.89)));
      float wetness=dxWater*(.6+.4*smoothstep(.22,.76,dxPool));
      diffuseColor.rgb*=1.-.32*wetness;
      roughnessFactor=mix(roughnessFactor,.105,wetness);`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      if(dxWater>.01){
        vec2 wave=sin(dxUV*14.+vec2(dxTime*5.,dxTime*3.))+sin(dxUV.yx*6.-dxTime*2.);
        normal=normalize(normal+wetness*.019*(mat3(viewMatrix)*vec3(wave.x,0.,wave.y)));
      }`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      vec3 rel=dxPos-dxCarPos;
      float trail=dot(rel,dxRear);
      float lateral=abs(dot(rel.xz,vec2(dxRear.z,-dxRear.x)));
      float lamp=exp(-3.*abs(lateral-.77)-.47*abs(trail-2.7)-abs(rel.y));
      totalEmissiveRadiance+=vec3(1.,.016,.004)*lamp*wetness*dxBrake;`);
  };
  base.dispose();
  return road;
}
function wetFrame(dt){
  state.covered=fx.rain&&hasDistrict&&z< -455&&Number.isFinite(deckRay(x,z,state.elevation+19,16.6));
  const u=wetUniforms;
  u.dxTime.value+=dt;
  u.dxWater.value+=((fx.rain?1:0)-u.dxWater.value)*(1-Math.exp(-dt*1.65));
  u.dxCarPos.value.copy(car.position);
  u.dxRear.value.set(sin(yaw),0,cos(yaw));
  u.dxBrake.value=state.brake||state.handbrake||state.drift?1.1:.18;
}
