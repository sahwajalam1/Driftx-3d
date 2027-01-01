// Each supplied model faces +Z. Use one car frame and a shared handling profile.
const fleet=[
  {id:'bmw',title:'BMW M4',label:'BMW M4',url:'./models/bmw_m4.glb'},
  {id:'jesko',title:'Koenigsegg Jesko',label:'Jesko',url:modelPaths.jesko},
  {id:'supra',title:'Toyota Supra',label:'Supra',url:modelPaths.supra}
];
let activeCar=fleet.find(v=>v.id===DXPlay.data.vehicle)||fleet[0],swapping=false;
window.dxMotor=drivetrains[activeCar.id];
async function selectVehicle(v){
  if(swapping||playing||v===activeCar)return;
  swapping=true;
  $('go').disabled=true;
  const status=$('swapStatus');status.hidden=false;status.textContent='Loading '+v.title+'…';
  const previous=activeCar;
  try{
    const asset=await readVehicle(v);
    const saved={bodyPivot,paint,stockColor,axles,tailLamps,contacts:car.userData.rearContacts,
      roots:car.children.slice(),lamps:headLamps.splice(0),levels:lods.splice(0)};
    activeCar=v;paint=null;axles=[];tailLamps=[];
    try{
      installVehicle(asset);
      if(axles.filter(a=>a?.radius).length!==4)throw Error('Missing wheel geometry');
    }catch(error){
      releaseVehicle(car.children.filter(c=>!saved.roots.includes(c)),lods.splice(0));
      activeCar=previous;({bodyPivot,paint,stockColor,axles,tailLamps}=saved);
      headLamps.splice(0,headLamps.length,...saved.lamps);lods.push(...saved.levels);
      car.userData.rearContacts=saved.contacts;throw error;
    }

    releaseVehicle([saved.bodyPivot,...saved.axles.map(a=>a.steer)],saved.levels);
    window.dxMotor=drivetrains[v.id];DXPlay.data.vehicle=v.id;
    gfx.carBuilt();applyPaint();applyLights(false);menu();DXPlay.persist();persist();
    status.hidden=true;
  }catch(e){
    console.error(e);status.textContent='Could not load '+v.label+' • Try again';
    setTimeout(()=>{if(!swapping)status.hidden=true},3000);
  }finally{swapping=false;$('go').disabled=false}
}
function releaseVehicle(roots,levels){
  const shared=new Set(Object.values(mapsDX)),textures=new Set(),materials=new Set();
  for(const root of roots){
    root.removeFromParent();
    root.traverse(o=>{
      if(!o.isMesh)return;
      o.geometry.dispose();materials.add(o.material);
    });
  }
  for(const m of materials){
    for(const t of Object.values(m))if(t?.isTexture&&!shared.has(t))textures.add(t);
    m.dispose();
  }
  // Decoded image data belongs to the GLB cache.
  for(const t of textures)t.dispose();
  for(const l of levels){l.original.dispose();l.simple.dispose()}
}
function fleetMaterial(mesh,cache){
  const m=mesh.material;
  const tail=m.name==='taillights'||/TAILLIGHT_LENS.*mm_lights/i.test(mesh.name);
  const head=m.name==='light'||/HEADLIGHT_LENS.*mm_lights/i.test(mesh.name);
  if(head||tail){
    const lamp=m.clone();if(head)glossDX(lamp);
    lamp.emissive.setHex(tail?0xff0802:0xe4efff);
    lamp.emissiveIntensity=0;lamp.onBeforeCompile=lampTag;
    (tail?tailLamps:headLamps).push(lamp);
    return lamp;
  }
  if(cache.has(m))return cache.get(m);
  let out=m;
  if(/^(carpaint|jeskoVehicle_Exterior_mm_ext1)$/i.test(m.name)){
    out=satinDX(m);
    paint=out;stockColor=out.color.clone();
  }else if(/paint/i.test(m.name))out=satinDX(m);
  else if(/mm_wheel|rim/i.test(m.name)){
    m.color.setHex(0xb8860b);m.metalness=.95;m.roughness=.22;
  }else if(/carbon/i.test(m.name)){
    Object.assign(m,{map:mapsDX.weave,normalMap:mapsDX.thread,roughnessMap:mapsDX.fiber});
  }else if(m.name==='brake')m.userData.caliper=true;
  if(/glass|window|windscreen|headlight|lens/i.test(m.name)&&!out.userData.caliper)glossDX(out);
  cache.set(m,out);return out;
}
let bodyPivot,paint,stockColor,tailLamps=[],axles=[],garagePad;
const horizon=new T.Color(0x9fb1c1);
async function environment(){
  const hdr=await new RGBELoader().loadAsync('./hdri/sky.hdr',dxBoot.track('sky'));
  hdr.mapping=T.EquirectangularReflectionMapping;
  // Bound the cubemap prefilter cost on integrated graphics.
  if(save.q<2&&hdr.image.width===2048&&hdr.image.height===1024){
    const src=hdr.image.data, dst=new Uint16Array(1024*512*4);
    for(let y=0;y<512;y++)for(let x=0;x<1024;x++){
      const a=4*(y*4096+x*2),b=(y*1024+x)*4;
      for(let c=0;c<3;c++){
        const f=T.DataUtils.fromHalfFloat;
        dst[b+c]=T.DataUtils.toHalfFloat(.25*(f(src[a+c])+f(src[a+4+c])+f(src[a+8192+c])+f(src[a+8196+c])));
      }
      dst[b+3]=0x3c00;
    }
    hdr.image={data:dst,width:1024,height:512};hdr.needsUpdate=true;
  }
  // Compress the sun in linear HDR before PMREM, retaining overcast sky detail.
  const skyPixels=hdr.image.data,decode=T.DataUtils.fromHalfFloat,encode=T.DataUtils.toHalfFloat;
  for(let i=0;i<skyPixels.length;i+=4){
    const r=decode(skyPixels[i]),g=decode(skyPixels[i+1]),b=decode(skyPixels[i+2]);
    const lum=.2126*r+.7152*g+.0722*b;
    const weight=M.v5?.70/(1+lum*.105):.31/(1+lum*.34);
    skyPixels[i]=encode((r*.57+lum*.43)*weight*(M.v5?1.02:.95));
    skyPixels[i+1]=encode((g*.57+lum*.43)*weight);
    skyPixels[i+2]=encode((b*.57+lum*.43)*weight*(M.v5?.99:1.06));
  }
  const pmrem=new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const target=pmrem.fromEquirectangular(hdr);
  scene.environment=target.texture;
  scene.background=target.texture;
  scene.backgroundBlurriness=M.v5?.025:.11;
  scene.backgroundIntensity=M.v5?.95:.77;
  pmrem.dispose();
  // Estimate horizon chromaticity from the supplied equirectangular panorama.
  const {width,height,data}=hdr.image;
  const sample=new T.Color(0,0,0);
  for(let j=0;j<width;j+=8){
    const i=(Math.floor(height*.51)*width+j)*4;
    sample.r+=min(2,T.DataUtils.fromHalfFloat(data[i]));
    sample.g+=min(2,T.DataUtils.fromHalfFloat(data[i+1]));
    sample.b+=min(2,T.DataUtils.fromHalfFloat(data[i+2]));
  }
  sample.multiplyScalar(8/width);
  hdr.dispose();
  if(sample.r+sample.g+sample.b>.001)horizon.copy(sample).multiplyScalar(.5/max(.04,sample.r,sample.g,sample.b));
}
function contactShadow(){
  const cv=document.createElement("canvas");cv.width=256;cv.height=512;
  const ctx=cv.getContext("2d");
  ctx.save();ctx.translate(128,256);ctx.scale(1,2);
  const shadow=ctx.createRadialGradient(0,0,36,0,0,125);
  shadow.addColorStop(0,"black");shadow.addColorStop(.55,"rgba(0,0,0,.91)");shadow.addColorStop(1,"transparent");
  ctx.fillStyle=shadow;ctx.fillRect(-128,-128,256,256);ctx.restore();
  const plane=new T.Mesh(new T.PlaneGeometry(2.86,5.82),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(cv),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,color:0x040507
  }));
  plane.rotation.x=-pi/2;plane.material.opacity=.75;plane.position.y=.02;plane.name='Contact';plane.userData.contact=true;
  plane.renderOrder=1;car.add(plane);
  garagePad=streetRect(scene,0,0,30,48,-.003);
}
function finishMaterial(m){
  const name=m.name.toLowerCase(),body=name.includes('painttnr'),glass=name.includes('glasswind')||name==='glass';
  const carbon=/carbon|spoiler|splitter|wing|diffuser|basematerial|base_material1\.001/.test(name);
  let out=m;
  if(body||glass||carbon){
    out=finishDXMaterial();T.MeshStandardMaterial.prototype.copy.call(out,m);
    if(!isMobile)out.defines={STANDARD:"",PHYSICAL:""};out.name=m.name;
  }
  out.envMapIntensity=.65;
  if(body){
    out=satinDX(m);out.map=null;out.color.setHex(0x14161a);
    paint=out;stockColor=out.color.clone();
  }
  if(carbon){
    out.color.setHex(0xffffff);
    Object.assign(out,{map:mapsDX.weave,normalMap:mapsDX.thread,roughnessMap:mapsDX.fiber,metalness:.28,roughness:.68,clearcoat:1,clearcoatRoughness:.18});
    out.normalScale.setScalar(.42);
  }
  if(glass){
    out.color.setHex(0xc9d4dc);out.map=null;out.metalness=0;out.opacity=1;out.transparent=false;
    out.transmission=isMobile?0:.9;
    if(!out.transmission){out.transparent=true;out.opacity=.42;out.color.setHex(0x26343e)}out.thickness=.018;out.roughness=.05;out.ior=1.5;out.specularIntensity=1;
    out.clearcoat=1;out.clearcoatRoughness=.04;glossDX(out);
  }
  if(name==='main'||/rim/.test(name)){
    out.color.setHex(0xb8860b);out.metalness=.95;out.roughness=.2;out.map=null;out.envMapIntensity=1.3;
  }
  if(name==='material.002'||/caliper/.test(name)){
    out.color.setHex(0xd9261c);out.metalness=.6;out.roughness=.3;out.map=null;out.userData.caliper=true;
  }
  if(name==='emit'||/headlight|windscreen|windshield|lens/.test(name))glossDX(out);
  if(name==='emit'){out.emissiveIntensity=0;out.onBeforeCompile=lampTag;headLamps.push(out)}
  if(name==='red_glass'||name==='wmit_red'){
    out.transparent=false;out.opacity=1;out.emissive.setHex(0xff0000);out.emissiveIntensity=3.5;
    out.onBeforeCompile=lampTag;tailLamps.push(out);
  }
  out.needsUpdate=true;return out;
}
// All beam coordinates are in the normalized M4 frame (forward is -Z).
const headBeams=[],headLamps=[];
let lightPhase=0,lightsOn=false;
function welcomeLights(on){
  lightsOn=on;
  if(!on){lightPhase=0;applyLights(false)}
}
function tickLights(dt,braking){
  if(lightsOn)lightPhase=Math.min(1,lightPhase+dt/.6);
  applyLights(braking);
}
function applyLights(braking){
  const level=lightPhase*lightPhase*(3-2*lightPhase);
  for(const m of headLamps)m.emissiveIntensity=3.5*level;
  for(const m of tailLamps)m.emissiveIntensity=(braking?5:3.5)*level;
  setBeams(level);
}
function installExhaust(){
  const plume=new T.ConeGeometry(.056,.36,12,1,true).rotateX(Math.PI/2).translate(0,0,.18);
  const fire=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying float heat;void main(){
      heat=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying float heat;void main(){
      vec3 color=mix(vec3(.06,.38,1.),vec3(1.,.27,.025),smoothstep(.18,.78,heat));
      gl_FragColor=vec4(color*1.7,.72*(1.-smoothstep(.55,1.,heat)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const id=typeof activeCar==='undefined'?'bmw':activeCar.id;
  const tips=id==='jesko'?[[0,.405,2.38]]:id==='supra'?[[-.69,.30,2.34],[.69,.30,2.34]]:[[-.585,.27,2.39],[-.43,.27,2.39],[.43,.27,2.39],[.585,.27,2.39]];
  for(const [x,y,z] of tips){
    const jet=new T.Mesh(plume,fire);
    jet.position.set(x,y-bodyPivot.position.y,z);jet.castShadow=jet.receiveShadow=false;
    jet.userData.flame=true;jet.visible=false;jet.renderOrder=4;
    bodyPivot.add(jet);
  }
}
function installBeams(){
  for(const side of [-1,1]){
    const beam=new T.SpotLight(0xf0f6ff,0,32,.33,.78,2);
    beam.position.set(side*.72,.69,-2.37);
    beam.target.position.set(side*1.55,0,-13);
    beam.castShadow=false;
    beam.visible=false;
    car.add(beam,beam.target);
    headBeams.push(beam);
  }
}
function setBeams(level){
  for(const beam of headBeams){
    beam.visible=level>0;
    beam.intensity=level*(DXPlay.biome===1?190:120);
  }
}
async function loadPlayer(){
  installVehicle(await readVehicle(activeCar));
  installBeams();contactShadow();gfx?.carBuilt();applyPaint();
}
async function readVehicle(vehicle){
  const asset=await loadModelDX(vehicle.url,swapping?undefined:dxBoot.track('car'));
  await MeshoptSimplifier.ready;
  const scene=asset.scene.clone(true),materials=new Map();
  scene.traverse(o=>{
    if(!o.isMesh)return;
    o.geometry=o.geometry.clone();
    if(!materials.has(o.material))materials.set(o.material,o.material.clone());
    o.material=materials.get(o.material);
  });
  return {scene,parser:asset.parser};
}
function installVehicle({scene:model,parser}){
  const frame=new T.Group();frame.name=activeCar.title;frame.add(model);
  frame.rotation.y=pi;
  const bounds=new T.Box3().setFromObject(frame,true);
  if(bounds.isEmpty())throw Error('Empty car model');
  const dimensions=bounds.getSize(new T.Vector3());
  const ratio=4.82/dimensions.z;
  frame.scale.setScalar(ratio);
  const center=bounds.getCenter(new T.Vector3());
  frame.position.set(-center.x*ratio,-bounds.min.y*ratio,-center.z*ratio);
  car.add(frame);car.updateMatrixWorld(true);
  const wheelMeshes=[],materialCache=new Map();
  model.traverse(obj=>{
    if(!obj.isMesh)return;
    if(activeCar.id!=='bmw'){
      obj.material=fleetMaterial(obj,materialCache);
      obj.castShadow=!obj.material.transparent;
      const tyre=/tyre|tire/i.test(obj.material.name);
      const named=activeCar.id==='jesko'?/LOD_A_(WHEEL|ROTOR|TYRE)_/i.test(obj.name):/^Plane0(16|18|20|74)_/i.test(obj.name);
      if(named&&obj.material.name==='GlossBlackpaint'){
        obj.material=obj.material.clone();obj.material.color.setHex(0xb8860b);
        obj.material.metalness=.94;obj.material.roughness=.23;
      }
      if(named||tyre||obj.material.userData.caliper)wheelMeshes.push({mesh:obj,tyre,named});
      return;
    }
    if(!materialCache.has(obj.material))materialCache.set(obj.material,finishMaterial(obj.material));
    obj.material=materialCache.get(obj.material);
    obj.castShadow=!obj.material.transparent;
    obj.receiveShadow=false;
    if(obj.material.transparent)obj.renderOrder=2;
    // M4 combines wheel primitives across axles. Also accept named wheel meshes.
    const tyre=/tyre|tire/i.test(obj.material.name);
    const named=/wheel|tyre|tire|rim(?:[._ -]|$)/i.test(obj.name+' '+obj.material.name)
      && !/steering|arch|well|spare|caliper/i.test(obj.name+' '+obj.material.name);
    if(obj.material.userData.caliper||tyre||named||/^(main|metalblack|disk[._]001|Material[._]001)$/i.test(obj.material.name))
      wheelMeshes.push({mesh:obj,tyre,named});
  });
  buildWheels(wheelMeshes);
  bodyPivot=new T.Group();
  bodyPivot.position.y=.38;
  frame.position.y-=bodyPivot.position.y;
  bodyPivot.add(frame);
  car.add(bodyPivot);
  splitWindows(frame);
  installExhaust();
  if(!paint)throw Error('Missing vehicle paint');
  if(window.DXMobile.touch||!parser?.json?.asset?.extras?.mobileOptimized){
    prepareLods(bodyPivot);chooseLod();
  }

}
function buildWheels(wheelMeshes){
  const v=new T.Vector3(),center=new T.Vector3();
  const local=new T.Matrix4().copy(car.matrixWorld).invert();
  for(const {mesh,tyre,named} of wheelMeshes){
    const geom=mesh.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(local,mesh.matrixWorld));
    const pos=geom.attributes.position,idx=geom.index?.array;
    const groups=[[],[],[],[]],rest=[];
    for(let i=0;i<(idx?idx.length:pos.count);i+=3){
      const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2;
      center.fromBufferAttribute(pos,a).add(v.fromBufferAttribute(pos,b)).add(v.fromBufferAttribute(pos,c)).multiplyScalar(1/3);
      const x=Math.abs(center.x),z=Math.abs(center.z);
      // Leave unrelated trim on shared materials fixed to the chassis.
      const bucket=x>.46 && z>.72 && z<2.08 && center.y<.9
        ?groups[(center.x>0?2:0)+(center.z>0?1:0)]:rest;
      bucket.push(a,b,c);
    }
    if(rest.length===(idx?idx.length:pos.count)){geom.dispose();continue}
    groups.forEach((indices,j)=>{
      if(!indices.length)return;
      const geo=geom.clone();geo.setIndex(indices);
      geo.boundingBox=geo.boundingSphere=null;
      const piece=new T.Mesh(geo,mesh.material);
      if(!axles[j]){
        const steer=new T.Group(),spin=new T.Group();
        car.add(steer);steer.add(spin);
        axles[j]={steer,spin,box:new T.Box3(),fallback:new T.Box3()};
      }
      const wheel=axles[j];
      if(tyre||named){
        const bounds=tyre?wheel.box:wheel.fallback;
        for(const k of indices)bounds.expandByPoint(v.fromBufferAttribute(pos,k));
      }
      wheel.spin.add(piece);
    });
    if(rest.length){
      mesh.geometry=mesh.geometry.clone();
      mesh.geometry.setIndex(rest);
    }else mesh.removeFromParent();
    geom.dispose();
  }
  car.userData.rearContacts=[];
  axles.forEach((a,i)=>{
    const box=a.box.isEmpty()?a.fallback:a.box;
    if(box.isEmpty())return;
    box.getCenter(a.steer.position);
    a.radius=T.MathUtils.clamp((box.max.y-box.min.y)/2,.22,.55);
    a.restY=a.steer.position.y;
    for(const part of a.spin.children)part.geometry.translate(-a.steer.position.x,-a.steer.position.y,-a.steer.position.z);
    for(const part of [...a.spin.children])if(part.material.userData.caliper)a.steer.add(part);
    a.rotors=[];
    for(const part of a.spin.children){
      const mat=part.material;
      if(mat.emissive&&/^(?:(?:brake[ ._-]?)?(?:disk|disc|rotor))(?:[._ -]|$)/i.test(mat.name)){
        part.material=mat.clone();
        a.rotors.push({material:part.material,base:mat.emissive.clone(),heat:0});
      }
    }
    if(i%2)car.userData.rearContacts[i>>1]=a.steer.position;
  });
}
function suspension(dt,lateral,gas,boost,brake,speed,s){
  const lean=-.068*Math.tanh(lateral/(s?.drift?19:30));
  const pitch=s?.burnout?.049:brake&&speed>.3?-.044:(boost?.036:gas?.021:0);
  bodyPivot.rotation.x+=(pitch-bodyPivot.rotation.x)*(1-Math.exp(-dt*8.5));
  bodyPivot.rotation.z+=(lean-bodyPivot.rotation.z)*(1-Math.exp(-dt*7.4));
}
// Match inside/outside front wheels to a common turning center.
function wheelSteerAngle(angle,lateral,wheelbase){
  if(Math.abs(angle)<1e-5)return 0;
  const sign=Math.sign(angle),radius=wheelbase/Math.tan(Math.abs(angle));
  return sign*Math.atan(wheelbase/Math.max(.3,radius+sign*lateral));
}
// Visual-only individual suspension travel; the chassis/deck physics remains authoritative.
function wheelContactOffset(a,matrix,ground){
  const {x,z}=a.steer.position,e=matrix.elements;
  const wx=e[0]*x+e[4]*a.restY+e[8]*z+e[12];
  const wy=e[1]*x+e[5]*a.restY+e[9]*z+e[13];
  const wz=e[2]*x+e[6]*a.restY+e[10]*z+e[14];
  const bottom=wy-a.radius*Math.sqrt(Math.max(0,1-e[1]*e[1]));
  const height=ground(wx,wz,bottom,.8);
  if(!Number.isFinite(height)||Math.abs(e[5])<.65)return 0;
  return Math.max(-.18,Math.min(.18,(height-bottom+.006)/e[5]));
}
function vehicleWheelbase(){
  const front=axles[0]?.steer.position.z,rear=axles[1]?.steer.position.z;
  return Number.isFinite(front+rear)?Math.max(2.1,Math.min(3.3,Math.abs(rear-front))):dxMotor.wheelbase;
}
function rollCar(steering,braking,distance,dt=0,s){
  const angle=Math.max(-.65,Math.min(.65,steering*.32));
  const wheelbase=vehicleWheelbase();
  if(playing&&distance!==null&&!impact.righting)car.updateMatrix();
  axles.forEach((a,i)=>{
    if(!a.radius)return;
    for(const rotor of a.rotors){
      const hot=s&&(s.drift||(braking&&Math.abs(s.v)>12));
      rotor.heat=distance===null?0:rotor.heat+((hot?1:0)-rotor.heat)*(1-Math.exp(-dt*(hot?1.2:.55)));
      const k=.38*rotor.heat;
      rotor.material.emissive.copy(rotor.base);
      rotor.material.emissive.r+=k;rotor.material.emissive.g+=k*.12;
    }
    const target=i%2===0?wheelSteerAngle(angle,a.steer.position.x,wheelbase):0;
    a.steer.rotation.y=distance===null?0:a.steer.rotation.y+(target-a.steer.rotation.y)*(1-Math.exp(-dt*24));
    const offset=playing&&distance!==null&&!impact.righting?wheelContactOffset(a,car.matrix,surfaceY):0;
    a.steer.position.y=distance===null?a.restY:a.steer.position.y+(a.restY+offset-a.steer.position.y)*(1-Math.exp(-dt*28));
    // Each wheel rolls according to its real mesh radius and inner/outer arc.
    const k=Math.tan(angle)/wheelbase,side=1+a.steer.position.x*k;
    const arc=i%2===0?Math.hypot(side,wheelbase*k):side*(s?.handbrake?.18:1);
    const roll=i%2&&s?.burnout?dt*24:distance*arc;
    a.spin.rotation.x=distance===null?0:(a.spin.rotation.x-roll/a.radius)%(2*Math.PI);
  });
  tickLights(dt,braking);
}
function applyPaint(){
  if(!paint)return;
  if(tune.color==='stock')paint.color.copy(stockColor);else paint.color.set(tune.color);
  cacheKey="";persist();
}
function garageInfo(){
  refreshVS();
  $("coins").textContent="• "+D.coins+" COINS";
  const city=M.cityStart&&DXPlay.data.mode===0;
  $("map").textContent="Map · "+(M.cityStart&&!city?"Alpine Junction":M.name);
  $("go").textContent=M.v5?"DRIVE NOVARACITY":city?"DRIVE CITY":"DRIVE";
  $("cityDrive").textContent=M.v5?"Spawn · "+(D.v5Spawn||"Tokyo"):maha?"Tokyo":"Hongcity";
  $("gamemode").textContent=M.v5?"Free Roam":modes[D.mode]+" ▾";
  $("hint").textContent=activeCar.title;
  $("nameplate").textContent=$("carTitle").textContent=activeCar.title;
}
function menu(){
  garageInfo();
  $("tabs").replaceChildren();$("options").replaceChildren();
  ["Cars","Paint","Handling"].forEach((label,n)=>button("tabs",label,()=>{tab=n;menu()},tab===n));
  const opt=(label,k,v)=>button("options",label,()=>{tune[k]=v;applyPaint();menu()},tune[k]===v);
  if(tab===0){
    for(const v of fleet){
      const b=button("options",v.label,()=>selectVehicle(v),v===activeCar,"vehicle");
      b.dataset.car=v.id;b.setAttribute("aria-pressed",String(v===activeCar));
    }
  }else if(tab===1){
    for(const [key,label] of [['stock','Factory paint'],['#ffffff','Pearl White'],['#15171c','Black'],['#b70819','Red'],['#19479a','Blue'],['#d6dae2','Silver'],['#f0c637','Yellow']]){
      const b=button("options","",()=>{tune.color=key;applyPaint();menu()},tune.color===key,"sw");
      b.style.background=key==='stock'?'#'+stockColor.getHexString():key;b.ariaLabel=label;b.title=label;
    }
  }else{
__TUNE__
  }
}

function satinDX(m){
  const out=new T.MeshStandardMaterial().copy(m);
  return Object.assign(out,{transparent:false,opacity:1,depthWrite:true,side:T.FrontSide,
    alphaTest:0,alphaMap:null,alphaHash:false,blending:T.NormalBlending,
    metalnessMap:null,roughnessMap:null,roughness:.72,metalness:.18,envMapIntensity:.85,clearcoat:0,transmission:0});
}
function glossDX(m){
  return Object.assign(m,{roughness:.08,metalness:.1,envMapIntensity:1.5,roughnessMap:null,metalnessMap:null});
}
// Work in normalized vehicle coordinates. Never animate a shared windshield material.
function splitWindows(frame){
  const panes=bodyPivot.userData.panes=[];
  car.updateMatrixWorld(true);
  const inv=car.matrixWorld.clone().invert(),A=new T.Vector3(),B=A.clone(),C=A.clone(),P=A.clone(),N=A.clone();
  const panesToAdd=[];
  frame.traverse(o=>{
    if(!o.isMesh||!/window|glass|windscreen/i.test(o.material.name+' '+o.name)||
      /red_glass|tail.?light|head.?light|lens|mirror|rear.?window/i.test(o.material.name+' '+o.name))return;
    const m=inv.clone().multiply(o.matrixWorld),g=o.geometry,idx=g.index,attr=g.attributes.position;
    const bb=new T.Box3();
    for(let j=0;j<attr.count;j++)bb.expandByPoint(P.fromBufferAttribute(attr,j).applyMatrix4(m));
    if(bb.max.y<.82||bb.min.z>.64||bb.max.z<-.86)return;
    const single=(bb.min.x>.44||bb.max.x<-.44)&&bb.min.z>-.96&&bb.max.z<.83;
    if(activeCar.id==='jesko'&&!single&&bb.min.z<-.95&&bb.max.z<-.2)return;
    const glass=new T.MeshStandardMaterial({name:'Cabin glass',color:0x556875,transparent:true,
      opacity:.23,roughness:.08,metalness:.1,envMapIntensity:1.5,side:T.DoubleSide,depthWrite:false});
    o.material=glass;o.castShadow=false;o.renderOrder=2;
    const side=[],rest=[];
    for(let j=0;j<(idx?idx.count:attr.count);j+=3){
      const a=idx?idx.getX(j):j,b=idx?idx.getX(j+1):j+1,c=idx?idx.getX(j+2):j+2;
      A.fromBufferAttribute(attr,a).applyMatrix4(m);B.fromBufferAttribute(attr,b).applyMatrix4(m);C.fromBufferAttribute(attr,c).applyMatrix4(m);
      P.copy(A).add(B).add(C).multiplyScalar(1/3);
      N.crossVectors(B.sub(A),C.sub(A)).normalize();
      const door=single||(activeCar.id!=='jesko'&&abs(P.x)>.52&&abs(P.x)<.93&&P.y>.83&&P.z>-.79&&P.z<(activeCar.id==='supra'?.74:.56)
        &&abs(N.x)>.59&&abs(N.x)>abs(N.z)*1.42);
      (door?side:rest).push(a,b,c);
    }
    if(!side.length)return;
    const bounds=new T.Box3();
    for(const i of side)bounds.expandByPoint(P.fromBufferAttribute(attr,i).applyMatrix4(m));
    const part=g.clone();part.setIndex(side);part.applyMatrix4(m);part.computeBoundingSphere();
    const pane=new T.Mesh(part,glass.clone());pane.renderOrder=3;pane.name='Moving door glass';
    pane.position.y=-bodyPivot.position.y;
    panes.push({pane,base:pane.position.y,drop:bounds.max.y-bounds.min.y+.02,merged:!single});
    panesToAdd.push(pane);
    if(rest.length){o.geometry=g.clone();o.geometry.setIndex(rest)}
    else o.visible=false;
  });
  for(const o of panesToAdd)bodyPivot.add(o);
}
