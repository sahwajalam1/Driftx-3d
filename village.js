// Shared north-park exit. The turnout is level with the existing drivable deck.
// Only the four supplied scans and the game's imported vegetation are drawn here.
const villageZ=-2520, villageEnd=-320;
let villageStart=false, villageRoot=null, villageRange=0;
const villageClusters=[];
function onVillageRoute(u,w){
  return M.cityStart && u>=-640 && u<=-293 && Math.abs(w-villageZ)<24;
}
function villageView(){
  if(!villageRoot)return;
  const eye=cam>=3?camera.position:car.position;
  const near=playing&&!D.mode&&eye.x>-1120&&eye.x<420&&Math.abs(eye.z-villageZ)<640;
  villageRoot.visible=near;
  if(near){
    for(const o of villageClusters)
      o.visible=Math.abs(eye.x-o.userData.center)<(isMobile?115:245)&&Math.abs(eye.z-villageZ)<210;
  }
  const wide=near&&eye.x> -680&&Math.abs(eye.z-villageZ)<260;
  if(wide&&camera.far<565){
    if(!villageRange)villageRange=camera.far;
    camera.far=565;camera.updateProjectionMatrix();
  }else if(!wide&&villageRange){
    if(camera.far===565)camera.far=villageRange;
    villageRange=0;camera.updateProjectionMatrix();
  }
}
function villageRadar(c){
  const g=c.getContext('2d');g.setTransform(c.width/260,0,0,c.height/260,0,0);
  g.clearRect(0,0,260,260);g.fillStyle='#8b99ab';
  g.fillRect(24,12,7,236);g.fillRect(30,94,54,72);
  g.fillStyle='#e4effa';g.fillRect(84,127,139,6);g.fillRect(206,119,22,22);
  g.font='bold 17px system-ui';g.fillStyle='#ffdc98';g.fillText('VILLAGE',158,104);
  g.font='bold 13px system-ui';g.fillText('PARK',37,86);
  g.fillStyle='#baff52';g.translate(84+.39*(x+640),130+.39*(z-villageZ));g.rotate(yaw);
  g.beginPath();g.moveTo(0,-10);g.lineTo(-7,7);g.lineTo(0,4);g.lineTo(7,7);g.fill();
}
async function buildVillage(){
  const root=villageRoot=new T.Group();root.name='Village approach';world.add(root);
  const [streetAsset,grass,rock,village]=await Promise.all(['street','grass_chunks','rock_terrain','village'].map(async name=>{
    const {scene}=await loadModelDX('./models/'+name+'.glb');
    scene.updateMatrixWorld(true);return scene;
  }));
  // The 80 m scanned street was resampled from the supplied frozen road.
  // Matching ends meet at the same height. No extra physics boxes on the scan.
  const part=streetAsset.getObjectByProperty('isMesh',true);
  const g=part.geometry.clone().applyMatrix4(part.matrixWorld);
  g.computeBoundingBox();
  const bounds=g.boundingBox,size=bounds.getSize(new T.Vector3()),p=g.attributes.position;
  if(Math.abs(size.z-80)>.01)throw Error('Use the fitted models/street.glb supplied in this build');
  for(let i=0;i<p.count;i++){
    const fade=Math.min(1,(40-Math.abs(p.getZ(i)))/3);
    p.setY(i,.009+fade*((p.getY(i)-bounds.min.y)/size.y-.5)*.013);
  }
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const deck=new T.Mesh(g,part.material);deck.name='Village · frozen street';
  for(let i=0;i<4;i++){
    const tile=deck.clone();tile.rotation.y=i%2?-Math.PI/2:Math.PI/2;
    tile.position.set(-600+i*80,0,villageZ);root.add(tile);
  }
  // Meet the street at its end without overlapping the surface.
  streetRect(root,-307,villageZ,26,48,.006);
  for(const sign of [-1,1])streetRect(root,-333,villageZ+sign*15.5,26,17,.006);
  const site=new T.Group(),scan=village.clone(true);
  const b=new T.Box3().setFromObject(scan,true),center=b.getCenter(new T.Vector3());
  // Sink the ragged photogrammetry perimeter into the field. Keep the
  // central hill intact. Work in the scan's coordinates, before site rotation.
  const point=new T.Vector3();
  scan.updateMatrixWorld(true);
  scan.traverse(o=>{
    if(!o.isMesh)return;
    const geo=o.geometry=o.geometry.clone(),attr=geo.attributes.position;
    const inv=o.matrixWorld.clone().invert();
    for(let i=0;i<attr.count;i++){
      point.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);
      const forward=(center.z-point.z)/(b.max.x-b.min.x);
      const side=Math.abs(point.x-center.x)/(b.max.x-b.min.x);
      const rim=Math.max(T.MathUtils.smoothstep(forward,.17,.35),T.MathUtils.smoothstep(side,.28,.44));
      point.y-=rim*(b.max.y-b.min.y)*.44;
      point.applyMatrix4(inv);attr.setXYZ(i,point.x,point.y,point.z);
    }
    geo.computeBoundingBox();geo.computeBoundingSphere();
  });
  scan.position.sub(new T.Vector3(center.x,b.min.y,center.z));
  const width=340;
  site.add(scan);site.scale.setScalar(width/(b.max.x-b.min.x));site.rotation.y=Math.PI/2;
  site.position.set(-139,-96,villageZ+8);site.name='Village';root.add(site);
  Object.assign(sceneryViews[5],{count:1,id:5,u:site.position.x,w:villageZ+2,width,h:14,yaw:-Math.PI/2});
  const tuft=grass.getObjectByName('rostlinka_07c_rostlinka_07c_0');
  const ground=grass.getObjectByName('ground_close_04_ground_close_04_0');
  const blade=new T.Mesh(tuft.geometry.clone().applyMatrix4(tuft.matrixWorld),tuft.material.clone());
  blade.material.alphaTest=.45;blade.material.transparent=false;blade.material.side=T.DoubleSide;
  blade.material.color.setHex(M.tokyo?0xc8d4c2:0xc4be8d);
  const turf=ground.material.map.clone();turf.wrapS=turf.wrapT=T.RepeatWrapping;
  turf.repeat.set(55,55);turf.needsUpdate=true;
  terrainTile(root,-375,villageZ,590,590,()=>-.059);
  const field=root.getObjectByName('Fuji · ground');field.material.map=turf;
  field.material.color.setHex(M.tokyo?0xa8ada8:0x94a87a);
  const outcrop=rock.clone(true);outcrop.scale.y=3.5;
  autumnBorder(blade,outcrop);
  // Back the cropped scan with imported peaks, outside the drive and staging area.
  const peak=prepareLandmark(mapsDX.terrain,2);
  for(const [u,w,span,angle] of [[-210,-2765,252,.53],[-225,-2260,305,-.7],[99,-2470,414,1.1]]){
    const o=peak.clone(true);o.scale.setScalar(span/peak.userData.span);
    o.position.set(u,-.18,w);o.rotation.y=angle;root.add(o);
  }
  const tree=M.tokyo?prepareLandmark((await loadModelDX(landscapeURLs[3])).scene,3):mapsDX.tree;
  let seed=M.tokyo?415:174;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  for(let i=0;i<9;i++){
    const sector=new T.Group(),cx=-620+i*40;
    sector.userData.center=cx;villageClusters.push(sector);root.add(sector);
    const clumps=[],trees=[],rocks=[];
    for(const side of [-1,1]){
      for(let j=0;j<(isMobile?82:155);j++){
        const u=cx+random()*40-20;
        if(u> -345)continue;
        const w=villageZ+side*(7.15+random()**2*4.5);
        clumps.push([u,-.084,w,random()*6.28,.64+random()*.71]);
      }
      if(i<7){
        for(let j=0;j<(isMobile&&!M.tokyo?1:2);j++)trees.push([cx-11+j*19,-.095,villageZ+side*(14+random()*14),random()*6,7+random()*6]);
        rocks.push([cx+random()*9,-.64,villageZ+side*(24+random()*11),random()*6,2.6+random()*4]);
      }else{
        trees.push([cx,-.09,villageZ+side*(32+random()*4),random()*6,9+random()*4]);
        rocks.push([cx,-.46,villageZ+side*41,random()*6,3.7]);
      }
    }
    originalRows(sector,blade,clumps,false,320);originalRows(sector,tree,trees);
    originalRows(sector,outcrop,rocks);
  }
  const border=[];
  for(let j=0;j<450;j++){
    const u=-292+random()*32,w=villageZ-44+random()*88;
    border.push([u,-.09,w,random()*6,.45+.65*random()]);
  }
  originalRows(root,blade,border,false,450);
  for(const s of [-1,1]){
    originalRows(root,tree,[[ -282,-.10,villageZ+s*25,1,10],[-272,-.10,villageZ+s*33,2,13]]);
    originalRows(root,outcrop,[[-284,-.68,villageZ+s*17,1.2,2.7]]);
  }
  root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=false});
  console.info('Village ready',M.name);
}

// Apply a local visibility change only for this draw, preserving city weather.
function renderDistrict(dt){
  if(!villageRoot?.visible||!scene.fog)return gfx.render(dt,state);
  const fog=scene.fog,base=fog.density;
  const strength=1-T.MathUtils.smoothstep(Math.hypot(camera.position.x+307,camera.position.z-villageZ),240,460);
  fog.density=T.MathUtils.lerp(base,.0021,strength);
  try{gfx.render(dt,state)}finally{fog.density=base}
}
