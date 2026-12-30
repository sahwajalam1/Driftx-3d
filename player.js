// The only player asset is the supplied M4. Original front is +Z; Drift X drives toward -Z.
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
  const pmrem=new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const target=pmrem.fromEquirectangular(hdr);
  scene.environment=target.texture;
  scene.background=target.texture;
  scene.backgroundBlurriness=.11;
  scene.backgroundIntensity=.77;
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
  ctx.filter="blur(16px)";ctx.fillStyle="rgba(0,0,0,.93)";
  ctx.beginPath();ctx.roundRect(32,46,192,420,51);ctx.fill();
  const plane=new T.Mesh(new T.PlaneGeometry(2.86,5.82),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(cv),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,color:0x040507
  }));
  plane.rotation.x=-pi/2;plane.position.y=.028;plane.name='Contact';plane.userData.contact=true;
  plane.renderOrder=1;car.add(plane);
  const tile=document.createElement('canvas');tile.width=tile.height=512;
  const brush=tile.getContext('2d');
  brush.fillStyle='#444b56';brush.fillRect(0,0,512,512);
  brush.lineWidth=1.8;brush.strokeStyle='#353944';brush.strokeRect(0,0,512,512);
  const floorTex=new T.CanvasTexture(tile);floorTex.colorSpace=T.SRGBColorSpace;
  floorTex.wrapS=floorTex.wrapT=T.RepeatWrapping;floorTex.repeat.set(48,48);
  garagePad=new T.Mesh(new T.CircleGeometry(60,72),new T.MeshStandardMaterial({map:floorTex,color:0x939ba5,roughness:.61,metalness:.1}));
  garagePad.rotation.x=-pi/2;garagePad.position.y=-.003;garagePad.receiveShadow=true;scene.add(garagePad);
}
function finishMaterial(m){
  const name=m.name.toLowerCase(),body=name.includes('painttnr'),glass=name.includes('glasswind')||name==='glass';
  let out=m;
  if((body||glass)&&!m.isMeshPhysicalMaterial){
    out=new T.MeshPhysicalMaterial();T.MeshStandardMaterial.prototype.copy.call(out,m);
  }
  out.envMapIntensity=0.65;
  if(body){
    out.clearcoat=1;out.clearcoatRoughness=.08;out.roughness=.22;
    paint=out;stockColor=out.color.clone();
  }
  if(glass){
    out.transparent=true;out.opacity=name==='glass'?.24:.46;out.depthWrite=false;
    out.roughness=.06;out.reflectivity=.93;out.clearcoat=1;out.clearcoatRoughness=.06;
    out.color.setHex(0x3d5969);out.forceSinglePass=true;
  }
  if(name==='emit'){out.emissiveIntensity=0;headLamps.push(out)}
  if(name==='red_glass'||name==='wmit_red'){
    out.emissive.setHex(0xff0803);out.emissiveIntensity=.62;tailLamps.push(out);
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
  for(const m of tailLamps)m.emissiveIntensity=(braking?5:.62)*level;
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
  for(const side of [-1,1])for(const offset of [.43,.585]){
    const jet=new T.Mesh(plume,fire);
    jet.position.set(side*offset,.27-bodyPivot.position.y,2.39);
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
  const loader=new GLTFLoader();
  const draco=new DRACOLoader().setDecoderPath('./draco/').setWorkerLimit(2);
  loader.setDRACOLoader(draco);
  const {scene:model,parser}=await loader.loadAsync('./models/bmw_m4.glb',dxBoot.track('car')).finally(()=>draco.dispose());
  const frame=new T.Group();frame.name='BMW M4';frame.add(model);
  frame.rotation.y=pi;
  const bounds=new T.Box3().setFromObject(frame,true);
  if(bounds.isEmpty())throw Error('Empty BMW model');
  const dimensions=bounds.getSize(new T.Vector3());
  const ratio=4.82/dimensions.z;
  frame.scale.setScalar(ratio);
  const center=bounds.getCenter(new T.Vector3());
  frame.position.set(-center.x*ratio,-bounds.min.y*ratio,-center.z*ratio);
  car.add(frame);car.updateMatrixWorld(true);
  const wheelMeshes=[],materialCache=new Map();
  model.traverse(obj=>{
    if(!obj.isMesh)return;
    if(!materialCache.has(obj.material))materialCache.set(obj.material,finishMaterial(obj.material));
    obj.material=materialCache.get(obj.material);
    obj.castShadow=!obj.material.transparent;
    obj.receiveShadow=false;
    if(obj.material.transparent)obj.renderOrder=2;
    // M4 combines wheel primitives across axles. Also accept named wheel meshes.
    const tyre=/tyre|tire/i.test(obj.material.name);
    const named=/wheel|tyre|tire|rim(?:[._ -]|$)/i.test(obj.name+' '+obj.material.name)
      && !/steering|arch|well|spare|caliper/i.test(obj.name+' '+obj.material.name);
    if(tyre||named||/^(main|metalblack|disk[._]001|Material[._]001)$/i.test(obj.material.name))
      wheelMeshes.push({mesh:obj,tyre,named});
  });
  buildWheels(wheelMeshes);
  bodyPivot=new T.Group();
  bodyPivot.position.y=.38;
  frame.position.y-=bodyPivot.position.y;
  bodyPivot.add(frame);
  car.add(bodyPivot);
  installBeams();installExhaust();
  if(!paint)throw Error('No M4 paint material');
  if(!parser?.json?.asset?.extras?.mobileOptimized){
    await MeshoptSimplifier.ready;prepareLods(frame.parent);chooseLod();
  }
  contactShadow();gfx?.carBuilt();applyPaint();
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
    a.radius=T.MathUtils.clamp((box.max.y-box.min.y)/2,.28,.45);
    for(const part of a.spin.children)part.geometry.translate(-a.steer.position.x,-a.steer.position.y,-a.steer.position.z);
    if(i%2)car.userData.rearContacts[i>>1]=a.steer.position;
  });
}
function suspension(dt,lateral,gas,boost,brake,speed){
  const lean=-.068*Math.tanh(lateral/30);
  const pitch=brake&&speed>.3?-.044:(boost?.036:gas?.021:0);
  bodyPivot.rotation.x+=(pitch-bodyPivot.rotation.x)*(1-Math.exp(-dt*8.5));
  bodyPivot.rotation.z+=(lean-bodyPivot.rotation.z)*(1-Math.exp(-dt*7.4));
}
function rollCar(steering,braking,distance,dt=0){
  axles.forEach((a,i)=>{
    if(!a.radius)return;
    const target=i%2===0?steering*.32:0;
    a.steer.rotation.y=distance===null?0:a.steer.rotation.y+(target-a.steer.rotation.y)*(1-Math.exp(-dt*24));
    a.spin.rotation.x=distance===null?0:(a.spin.rotation.x-distance/a.radius)%(2*Math.PI);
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
  $("go").textContent=city?"DRIVE CITY":"DRIVE";
  $("cityDrive").textContent=city?"Alpine Junction":"Hongcity";
  $("gamemode").textContent=modes[D.mode]+" ▾";
  $("hint").textContent="M4  /  WIDEBODY";
}
function menu(){
  garageInfo();
  $("tabs").replaceChildren();$("options").replaceChildren();
  ["Paint","Handling"].forEach((label,n)=>button("tabs",label,()=>{tab=n;menu()},tab===n));
  const opt=(label,k,v)=>button("options",label,()=>{tune[k]=v;applyPaint();menu()},tune[k]===v);
  if(tab===0){
    for(const [key,label] of [['stock','Original teal'],['#15171c','Black'],['#b70819','Red'],['#19479a','Blue'],['#d6dae2','Silver'],['#f0c637','Yellow']]){
      const b=button("options","",()=>{tune.color=key;applyPaint();menu()},tune.color===key,"sw");
      b.style.background=key==='stock'?'#0a4140':key;b.ariaLabel=label;b.title=label;
    }
  }else{
__TUNE__
  }
}
