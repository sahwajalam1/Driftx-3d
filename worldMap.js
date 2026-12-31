// Maha uses the original Hongcity street deck, west bypass and drag strip.
// The new loop meets the west side of the bypass at (-810,-2240).
const maha=M.cityStart&&!M.tokyo;
const zoneNames=['Hongcity','Cherry Pass','Frozen Lake','Fuji Forest'];
const zones=[],loopPoints=[],loopN=480;
let loopSpawn=false,zoneIndex=-1,zoneTimer=0;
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
      o.material=new T.MeshStandardMaterial({map:m.map,color:0x86b6d2,roughness:.37,metalness:.11,envMapIntensity:.65,side:T.DoubleSide});
    }
    if(id===2||id===1){
      // Roll the tile edges below ground. Preserve the original UVs and summit.
      const g=o.geometry=o.geometry.clone(),a=g.attributes.position,inv=o.matrixWorld.clone().invert();
      for(let j=0;j<a.count;j++){
        v.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld);
        const u=2*v.x/d.x,w=2*v.z/d.z;
        const edge=id===1?Math.hypot(u+.05*Math.sin(7*w),w+.045*Math.sin(9*u)):Math.max(Math.abs(u),Math.abs(w));
        const fall=T.MathUtils.smoothstep(edge,id===1?.83:.53,1);
        v.y=id===1?(1-fall)*(.0003*span+v.y*.025)-fall*span*.003:
          (1-fall)*v.y*2.65-fall*span*.02;
        v.applyMatrix4(inv);a.setXYZ(j,v.x,v.y,v.z);
      }
      g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    }
  });
  if(id===0){
    // Reconstruct a slope below the winding ribbon from its sampled elevations.
    const n=112,width=d.x+span*.28,length=d.z+span*.28;
    const g=new T.PlaneGeometry(width,length,n,n).rotateX(-Math.PI/2);
    const a=g.attributes.position,h=new Float32Array(a.count),colors=[];
    root.traverse(o=>{
      if(!o.isMesh)return;
      const p=o.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
        const x=Math.round((v.x/width+.5)*n),z=Math.round((v.z/length+.5)*n);
        h[z*(n+1)+x]=Math.max(h[z*(n+1)+x],v.y);
      }
    });
    for(let t=0;t<2;t++)for(let i=0;i<h.length;i++){
      const k=t?h.length-1-i:i,s=t?-1:1;
      h[k]=Math.max(h[k],(h[k-s]||0)-width/n*.89,(h[k-s*(n+1)]||0)-length/n*.86);
    }
    for(let k=0;k<a.count;k++){
      const u=a.getX(k)/width,w=a.getZ(k)/length;
      const edge=T.MathUtils.smoothstep(Math.max(Math.abs(u),Math.abs(w)),.39,.5);
      const noise=Math.sin(u*52+w*33)*Math.cos(57*w)+.45*Math.cos(96*u-34*w);
      a.setY(k,h[k]*(1-edge)*(.992+noise*.013)-span*.001);
      const col=new T.Color(0x394d38).lerp(new T.Color(0xa38a76),Math.min(1,h[k]/d.y*.67+.13*noise+.15));
      colors.push(col.r,col.g,col.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    add(pivot,g,new T.MeshStandardMaterial({vertexColors:true,roughness:.95}));
  }
  pivot.userData.span=span;pivot.userData.height=d.y;
  pivot.userData.sink=[0,0,.008,.045,.058][id];
  return pivot;
}

async function buildMaha(){
  const [hill,lake,peak,pine,falls]=await Promise.all(landscapeURLs.map((url,i)=>sceneryDX(url,scene=>prepareLandmark(scene,i))));
  // Space the scenery around the outside of the circuit, never in the collision index.
  const scenic=new T.Group();world.add(scenic);
  function prop(source,u,w,width,h=0,ry=0){
    if(!source)return;
    const o=source.clone(true),k=width/(source===pine?source.userData.height:source.userData.span);
    o.scale.setScalar(k);o.rotation.y=ry;o.position.set(u,h-width*source.userData.sink,w);
    scenic.add(o);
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
  }
  if(!maha)return;
  const curve=new T.CatmullRomCurve3([
    [-880,-2240],[-885,-2420],[-966,-2540],[-957,-2760],[-1090,-2940],
    [-1000,-3170],[-1070,-3410],[-1260,-3570],[-1590,-3610],[-1880,-3500],
    [-2010,-3280],[-1970,-2960],[-2050,-2700],[-1890,-2450],[-1790,-2250],
    [-1500,-2050],[-1200,-2020],[-975,-2050]
  ].map(([u,w])=>new T.Vector3(u,0,w)),true,'catmullrom',.45);
  curve.arcLengthDivisions=1800;
  for(let i=0;i<loopN;i++){
    const p=curve.getPointAt(i/loopN),t=curve.getTangentAt(i/loopN);
    loopPoints.push({x:p.x,z:p.z,nx:-t.z,nz:t.x,yaw:Math.atan2(-t.x,-t.z)});
  }
  const roadMat=asphaltDX(),paint=flat(0xdfd6b1);
  const root=new T.Group();world.add(root);
  const paved=(u,w,width,length,h)=>{
    const o=add(root,new T.PlaneGeometry(width,length).rotateX(-pi/2),roadMat,u,h,w);
    o.receiveShadow=true;
  };
  paved(-842,-2240,67,28,.004);
  paved(-843,-2189,47,80,.005);
  for(let i=0;i<=9;i++)box(root,paint,-847,.012,-2224+i*7,11,.012,.115);
  // Flat driveable shoulders are visual ground only. No invisible boundary boxes.
  const ground=new T.PlaneGeometry(1800,2100,180,210).rotateX(-pi/2),gp=ground.attributes.position;
  for(let j=0;j<gp.count;j++){
    const elevation=passHeight(gp.getX(j)-1716,gp.getZ(j)-2740);
    gp.setY(j,elevation-Math.min(.101,elevation*.5));
  }
  const shades=[];
  for(let i=0;i<gp.count;i++){
    const a=gp.getX(i)-1716,b=gp.getZ(i)-2740;
    const winter=T.MathUtils.smoothstep(-a+(b+2700)*.20+Math.sin(b*.04)*21,1100,1640);
    // Outside the driving corridor, broken ridgelines soften the far horizon.
    let dd=Infinity;
    for(let j=0;j<loopN;j+=3){
      const p=loopPoints[j];dd=Math.min(dd,(p.x-a)**2+(p.z-b)**2);
    }
    const clear=T.MathUtils.smoothstep(Math.sqrt(dd),62,178);
    const outer=T.MathUtils.smoothstep(Math.hypot((a+1450)/523,(b+2810)/782),1,1.18);
    const coast=1-T.MathUtils.smoothstep(a,-1030,-870);
    const ridges=(39+14*Math.sin(a*.021+b*.017)+9*Math.cos(b*.038-a*.027)+6*Math.sin(.085*b+.022*a)+4*Math.sin(.13*a+.092*b))*clear*outer*coast;
    gp.setY(i,gp.getY(i)+ridges);
    const color=new T.Color(0x53634b).lerp(new T.Color(0xc3d0d8),winter);
    color.lerp(new T.Color(winter>.6?0x718393:0x374742),T.MathUtils.smoothstep(ridges,0,32));
    color.multiplyScalar(.94+.08*Math.sin(a*.05)*Math.cos(b*.04)+randTerrain(i)*.14);
    shades.push(color.r,color.g,color.b);
  }
  function randTerrain(i){return Math.sin(i*34.374)*.5}
  ground.setAttribute('color',new T.Float32BufferAttribute(shades,3));ground.computeVertexNormals();
  add(root,ground,new T.MeshStandardMaterial({vertexColors:true,roughness:.94}),-1716,-.021,-2740);
  let seed=417;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Bake model transforms into instance matrices; preserve one shared geometry per part.
  const cherryCache=new Map();
  function scatter(group,model,rows,tint=false){
    if(!model||!rows.length)return;
    if(rows.length>12){
      for(let i=0;i<rows.length;i+=12)scatter(group,model,rows.slice(i,i+12),tint);
      return;
    }
    model.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
    const native=model.userData.span>0;
    const offset=native?new T.Matrix4():new T.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z);
    const obj=new T.Object3D();
    model.traverse(m=>{
      if(!m.isMesh)return;
      let material=m.material;
      let geometry=m.geometry;
      if(tint&&(/leaf|leav|foliage|crown/i.test(m.name+' '+material.name)||material.alphaTest)){
        if(!cherryCache.has(m)){
        geometry=m.geometry.clone();
        const col=geometry.attributes.color;
        if(col)for(let j=0;j<col.count;j++){
          const f=.46+Math.min(.54,col.getX(j)*.56);
          col.setXYZ(j,f,f*.7,f*.84)
        }
        material=material.clone();material.color.setHex(0xffccdf);material.map=mapsDX.leaf;material.roughness=.88;material.alphaTest=.5;material.transparent=false;material.side=T.DoubleSide;
        cherryCache.set(m,{geometry,material});}
        ({geometry,material}=cherryCache.get(m));
      }
      const batch=new T.InstancedMesh(geometry,material,rows.length);
      rows.forEach(([u,w,height,yaw,mode],i)=>{
        const k=height/Math.max(.001,native?(mode?model.userData.span:model.userData.height):mode?Math.max(size.x,size.z):size.y);
        obj.position.set(u,passHeight(u,w)-(native?height*model.userData.sink:.07),w);
        obj.scale.setScalar(k);
        obj.rotation.y=yaw;obj.updateMatrix();
        batch.setMatrixAt(i,obj.matrix.multiply(offset).multiply(m.matrixWorld));
      });
      if(model===mapsDX.tree)bindCards(batch);
      batch.castShadow=!isMobile;batch.receiveShadow=!isMobile;group.add(batch);
    });
  }
  for(let zone=0;zone<4;zone++){
    const group=new T.Group();group.name=zoneNames[zone];root.add(group);zones.push(group);
    const start=[420,60,180,300][zone],trees=[],fences=[];
    const positions=[],uv=[],idx=[],stripes=[];
    for(let k=0;k<=120;k++){
      const p=atLoop(start+k);
      for(const s of [-1,1]){
        const u=p.x+p.nx*11*s,w=p.z+p.nz*11*s;positions.push(u,passHeight(u,w)+.002,w);
        uv.push(s<0?0:4,(start+k)*curve.getLength()/loopN/5);
      }
      if(k===120)break;
      const j=k*2;
      idx.push(j,j+1,j+2,j+1,j+3,j+2);
      const next=atLoop(start+k+1),u=(p.x+next.x)/2,w=(p.z+next.z)/2;
      if(k%2===0)stripes.push([u,w,p.yaw]);
      if(Math.abs(p.z+2240)<63&&p.x> -965)continue;
      for(const s of [-1,1]){
        const d=(16+rand()*9)*s;
        if(zone===1||zone===3){
          if(!isMobile||k%3===0||zone===3)trees.push([p.x+p.nx*d,p.z+p.nz*d,5+rand()*5,rand()*6.28]);

        }
        if((zone===0||zone===1)&&k%2===0)fences.push([p.x+p.nx*s*12,p.z+p.nz*s*12,7,p.yaw+Math.PI/2,'rail']);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);geo.computeVertexNormals();
    const ribbon=new T.Mesh(geo,roadMat);ribbon.receiveShadow=true;group.add(ribbon);
    // Narrow shoulder paint follows the road mesh exactly, including elevation.
    const edgePos=[],edgeIndices=[];
    for(const side of [-1,1])for(let j=0;j<=120;j++){
      const k=edgePos.length/3;
      for(const f of [.923,.941]){
        const t=(1+f*side)*.5;
        for(let axis=0;axis<3;axis++){
          const b=j*6+axis;
          edgePos.push(positions[b]*(1-t)+positions[b+3]*t+(axis===1?.013:0));
        }
      }
      if(j&&!(zone===0&&j>55&&j<66))edgeIndices.push(k-2,k-1,k,k-1,k+1,k);
    }
    const lines=new T.BufferGeometry();
    lines.setAttribute('position',new T.Float32BufferAttribute(edgePos,3));lines.setIndex(edgeIndices);
    group.add(new T.Mesh(lines,flat(0xa8a59b)));
    const dash=new T.InstancedMesh(new T.BoxGeometry(.15,.009,4.4),paint,stripes.length),stub=new T.Object3D();
    stripes.forEach(([u,w,yaw],i)=>{stub.position.set(u,passHeight(u,w)+.026,w);stub.rotation.x=Math.atan((passHeight(u-2*sin(yaw),w-2*cos(yaw))-passHeight(u+2*sin(yaw),w+2*cos(yaw)))/4);stub.rotation.order="YXZ";stub.rotation.y=yaw;stub.updateMatrix();dash.setMatrixAt(i,stub.matrix)});group.add(dash);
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
    if(d<near){near=d;id=Math.floor((i+60)/120)%4}
  }
  if(id!==zoneIndex){
    zoneIndex=id;
    $('mapCaption').textContent=zoneNames[id]+' · Maha';
    for(let i=0;i<4;i++)zones[i].visible=Math.abs(i-id)!==2;
  }
  if(district)district.visible=u> -635&&w< -24&&w> -1700;
  const k=1-Math.exp(-dt*1.9);
  // Elevation also drives the camera ground sample on the mountain.
  if(camera.far<450&&id===3&&isMobile&&save.q!==1){camera.far=455;camera.updateProjectionMatrix()}
  else if(camera.far===455&&id!==3&&isMobile){camera.far=[215,150,320][save.q]-pressure*18;camera.updateProjectionMatrix()}
  scene.fog.color.lerp(climate[id],k);
  scene.fog.density+=([.0065,.0043,.0036,.003][id]-scene.fog.density)*k;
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
