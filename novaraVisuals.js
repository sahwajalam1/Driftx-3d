// NovaraCity — photographic ground materials, unique tree transforms, and one of each landmark.
// No procedural replacement of driving roads or collision triangles.
const novaraAssets=[
 {file:'hero_mountain',x:625,z:-146,width:580,bottom:-12,yaw:.24,vertical:1.42,role:'Hero Mountain • lake skyline'},
 {file:'novara_fuji',x:-760,z:-570,width:690,bottom:-29,yaw:-.31,role:'Fuji • distant volcanic skyline'},
 {file:'novara_mountains',x:60,z:950,width:910,bottom:-36,yaw:.41,role:'Alpine range • south skyline'},
 {file:'novara_waterfall',x:288,z:-211,width:44,bottom:-7,yaw:-Math.PI/2,role:'Waterfall • river valley'}
];
const novaraHash=(n)=>{n=Math.imul(n^n>>>16,0x7feb352d);n=Math.imul(n^n>>>15,0x846ca68b);return ((n^n>>>16)>>>0)/4294967296;};
const novaraRand=(seed,k)=>novaraHash((seed+Math.imul(k+1,0x9e3779b9))|0);
function novaraVaryTrees(root){
 root.updateMatrixWorld(true);
 const groups=[],seen=new Set(),oldLabels=[];
 root.traverse(o=>{
  if(/Japanese_shop_lettering/i.test(o.name))oldLabels.push(o);
  if(o.isMesh&&o.material?.name==='Tree • bark'&&o.parent&&!seen.has(o.parent)){
   const a=o.parent;
   if(a.children.some(c=>c.isMesh&&/^(Pine|Maple|Sakura|Oak) •/.test(c.material?.name||''))){
    const box=new T.Box3().setFromObject(a),size=box.getSize(new T.Vector3());
    if(size.x<34&&size.z<34&&size.y>1.4){groups.push({group:a,trunk:o,box,size});seen.add(a);}
   }
  }
 });
 for(const o of oldLabels)o.removeFromParent();
 const records=[];
 for(let i=0;i<groups.length;i++){
  const r=groups[i],g=r.group,anchor=new T.Box3().setFromObject(r.trunk).getCenter(new T.Vector3());
  anchor.y=r.box.min.y;
  const seed=((Math.round(anchor.x*997)^Math.imul(Math.round(anchor.z*991),131)^Math.imul(i+1,8191))|0);
  // Every standing tree gets a deterministically distinct crown width, height,
  // lean and rotation. Pivot remains at its existing trunk/ground contact.
  const rot=(novaraRand(seed,0)-.5)*Math.PI*2,sx=.83+novaraRand(seed,1)*.35,
        sy=.83+novaraRand(seed,2)*.39,sz=.82+novaraRand(seed,3)*.37,
        leanX=(novaraRand(seed,4)-.5)*.105,leanZ=(novaraRand(seed,5)-.5)*.105;
  const shape=new T.Matrix4().set(sx,leanX,0,0, 0,sy,0,0, 0,leanZ,sz,0, 0,0,0,1);
  const transform=new T.Matrix4().makeTranslation(anchor.x,anchor.y,anchor.z)
    .multiply(new T.Matrix4().makeRotationY(rot)).multiply(shape)
    .multiply(new T.Matrix4().makeTranslation(-anchor.x,-anchor.y,-anchor.z));
  const world=transform.multiply(g.matrixWorld);
  g.matrix.copy(g.parent.matrixWorld.clone().invert().multiply(world));g.matrixAutoUpdate=false;
  g.userData.novaraTreeSeed=seed;r.anchor=anchor;r.parameters=[rot,sx,sy,sz,leanX,leanZ];records.push(r);
 }
 root.updateMatrixWorld(true);
 console.info('NOVARACITY natural tree variants:',records.length);
 return records;
}
async function novaraSurfaceTextures(){
 const load=async f=>{
  const t=await new T.TextureLoader().loadAsync('./textures/'+f);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=isMobile?1:Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;
 };
 const [soil,stone,snow]=await Promise.all(['novara_soil.jpg','novara_stone.jpg','novara_snow.jpg'].map(load));
 return {soil,stone,snow};
}
function novaraMaterialDetail(m,kind,maps){
 const code=`
 varying vec3 nPos; varying vec3 nNorm;
 uniform sampler2D nSoil;uniform sampler2D nStone;uniform sampler2D nSnow;
 float nHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
 float nNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(nHash(i),nHash(i+vec2(1,0)),f.x),mix(nHash(i+vec2(0,1)),nHash(i+vec2(1,1)),f.x),f.y);}
 float nMacro(vec2 p){return .59*nNoise(p)+.27*nNoise(p*2.13+11.7)+.14*nNoise(p*5.19-4.6);}
 vec3 nGround(vec2 p){vec2 q=mat2(.81,-.586,.586,.81)*p*1.37+vec2(.6,.25);
  return mix(texture2D(nSoil,p).rgb,texture2D(nSoil,q).rgb,smoothstep(.23,.76,nNoise(p*.29)));}
 vec3 nRock(vec2 p){vec2 uv=vec2(.045,.42)+vec2(.15,.20)*fract(p);vec3 a=texture2D(nStone,uv).rgb;
  vec3 b=texture2D(nStone,vec2(.065,.66)+vec2(.17,.20)*fract(p*1.53+vec2(.17,.31))).rgb;
  return max(mix(a,b,.45),vec3(.055));}
 vec3 nPowder(vec2 p){return texture2D(nSnow,vec2(.045,.77)+vec2(.20,.18)*fract(p)).rgb;}
 `;
 const details={
 terrain:`
 vec2 p=nPos.xz;float variation=nMacro(p*.043);float slope=1.-abs(normalize(nNorm).y);
 vec3 soil=nGround(p*.27);vec3 rock=nRock(p*.15+vec2(nPos.y*.052,-nPos.y*.037));
 float green=smoothstep(.23,.73,variation);vec3 moss=soil*mix(vec3(.43,.72,.30),vec3(.69,.96,.48),green);
 vec3 base=mix(moss,rock*.78,smoothstep(.27,.68,slope+variation*.11));
 diffuseColor.rgb=mix(diffuseColor.rgb*.66,base,.87);
 `,
 alpine:`
 vec2 p=nPos.xz;float variation=nMacro(p*.035);vec3 N=abs(normalize(nNorm));vec3 w=pow(N,vec3(3.));w/=max(dot(w,vec3(1.)),.0001);
 vec3 rock=nRock(nPos.yz*.19)*w.x+nRock(p*.19)*w.y+nRock(nPos.xy*.19)*w.z;
 float snowline=46.+variation*37.;float snowCover=smoothstep(snowline-8.,snowline+11.,nPos.y)*smoothstep(.21,.73,N.y+variation*.19);
 vec3 powder=nPowder(p*.16)*vec3(1.04,1.05,1.10);
 vec3 low=nGround(p*.23)*vec3(.61,.73,.43);vec3 mineral=mix(low,rock*.81,smoothstep(.17,.54,1.-N.y+variation*.11));
 vec3 col=mix(mineral,powder,snowCover);
 diffuseColor.rgb=mix(diffuseColor.rgb*.54,col,.92);
 `,
 stone:`vec3 r=nRock(nPos.xz*.32+nPos.y*.09);diffuseColor.rgb=mix(diffuseColor.rgb*.8,r,.78);`,
 grass:`float fleck=nMacro(nPos.xz*1.9);float patch=nMacro(nPos.xz*.095);diffuseColor.rgb*=mix(vec3(.56,.66,.40),vec3(.91,1.02,.70),fleck*.6+patch*.4);`,
 leaf:`float c=nMacro(nPos.xz*.24+nPos.y*.17);float f=nNoise(nPos.xz*6.1+nPos.y*4.);diffuseColor.rgb*=mix(vec3(.60,.69,.53),vec3(.99,1.02,.88),c*.72+f*.28);`,
 bark:`float a=nMacro(vec2(nPos.x*7.+nPos.z*4.,nPos.y*.81));float b=nNoise(vec2(nPos.x*17.-nPos.z*14.,nPos.y*2.6));diffuseColor.rgb*=.48+.56*a+.11*b;`,
 blossom:`float a=nMacro(nPos.xz*.37+nPos.y*.78);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),.19)*(.70+.30*a);`,
 flower:`float a=nNoise(nPos.xz*8.7+nPos.y);diffuseColor.rgb*=.76+.24*a;`,
 building:`float a=nNoise(nPos.xz*2.5+nPos.y*1.2);float weather=nMacro(nPos.xz*.05+nPos.y*.065);diffuseColor.rgb*=.77+.15*a+.12*weather;`,
 snow:`vec3 p=nPowder(nPos.xz*.42);diffuseColor.rgb=mix(diffuseColor.rgb,p,.58);`
 };
 m.onBeforeCompile=s=>{
  s.uniforms.nSoil={value:maps.soil};s.uniforms.nStone={value:maps.stone};s.uniforms.nSnow={value:maps.snow};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 nPos;varying vec3 nNorm;')
   .replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
    vec4 np=vec4(transformed,1.0);vec3 nn=objectNormal;
    #ifdef USE_INSTANCING
     np=instanceMatrix*np;nn=mat3(instanceMatrix)*nn;
    #endif
    nPos=(modelMatrix*np).xyz;nNorm=normalize(mat3(modelMatrix)*nn);
   `);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+code)
   .replace('#include <map_fragment>','#include <map_fragment>\n'+details[kind]);
  if(['terrain','stone','alpine','bark','building'].includes(kind)){
   // Microdetail normal perturbation gives stone/soil their fine aggregate under light.
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   float nH=nNoise(nPos.xz*9.7+nPos.y*3.4)*.55+nNoise(nPos.xz*21.3+nPos.y*8.2)*.45;
   vec3 nDx=dFdx(vViewPosition),nDy=dFdy(vViewPosition);
   vec3 nR1=cross(nDy,normal),nR2=cross(normal,nDx);
   float nDet=dot(nDx,nR1);vec3 nGrad=sign(nDet)*(dFdx(nH)*nR1+dFdy(nH)*nR2);
   normal=normalize(abs(nDet)*normal-nGrad*.016);
   `);
  }
 };
 m.customProgramCacheKey=()=> 'novara-photo-v2-'+kind;
}
function novaraApplyMaterials(root,maps){
 const converted=new Map();
 root.traverse(o=>{
  if(!o.isMesh)return;
  const source=o.material,name=source.name||'';
  if(converted.has(source)){o.material=converted.get(source);return;}
  let kind=null;
  if(/^(Terrain • forest moss|Meadow •|Meadow flower bed|Terrain • emerald grass|Shore •|Trail •)/.test(name))kind='terrain';
  else if(/^(Alpine •|Hills •)/.test(name))kind='alpine';
  else if(/Terrain • granite/.test(name))kind='stone';
  else if(/^(Grass blade)/.test(name))kind='grass';
  else if(/^(Pine •|Oak •|Leaf veins)/.test(name))kind='leaf';
  else if(/^(Maple •|Sakura •)/.test(name))kind='blossom';
  else if(/^(Wildflower)/.test(name))kind='flower';
  else if(/Tree • bark/.test(name))kind='bark';
  else if(/^(Facade •|Concrete •)/.test(name))kind='building';
  else if(/^(Terrain • alpine powder|Snow road)/.test(name))kind='snow';
  if(kind){
   const m=source.clone();m.roughness=kind==='snow'?.88:kind==='building'?.79:.94;m.metalness=0;m.envMapIntensity=.45;
   // The source GLB's procedural Blender materials exported with white base
   // factors. A slight tint leaves a white, cartoon forest. Restore actual
   // measured-looking dark vegetation albedos before applying microdetail.
   if(kind==='leaf'){m.color.setHex(/Pine.*deep/.test(name)?0x293f2c:/Pine/.test(name)?0x4b6139:/Oak/.test(name)?0x496637:0x56693b);m.side=T.DoubleSide;}
   if(kind==='grass'){m.color.setHex([0x455f30,0x617542,0x3d542f,0x77834a][Number(name.slice(-1))]||0x52663a);m.side=T.DoubleSide;}
   if(kind==='blossom')m.color.setHex(/Sakura.*pale/.test(name)?0xe5b8c2:/Sakura/.test(name)?0xc9829b:/highlights/.test(name)?0xc18a49:0x99472b);
   if(kind==='bark')m.color.setHex(0x514137);
   if(kind==='building')m.color.setHex(/ivory/.test(name)?0xb2ada2:/blue/.test(name)?0x768a96:/charcoal/.test(name)?0x555a5e:/copper/.test(name)?0x917a64:/stone/.test(name)?0x9a8e7e:0x9c9d98);
   novaraMaterialDetail(m,kind,maps);converted.set(source,m);o.material=m;
  }else if(name.startsWith('Torii • vermilion')){const m=source.clone();m.color.setHex(0x843b26);m.roughness=.48;m.metalness=.02;converted.set(source,m);o.material=m;}
  else if(/Neon|Sky edge/.test(name)&&source.emissive){const m=source.clone();m.emissiveIntensity=Math.min(.7,m.emissiveIntensity);m.roughness=.6;converted.set(source,m);o.material=m;}
  else if(name==='UMAR warm streetlight emissive'&&source.emissive){source.emissiveIntensity=Math.min(source.emissiveIntensity,2.2);}
 });
}
// A continuous irregular low landscape skirt fills the visible world beyond the four
// playable zones. It is never used for driving collision and contains no repeated hill mesh.
function novaraOuterHeight(x,z){
 const a=Math.atan2(z,x),c=Math.cos(a),s=Math.sin(a),inner=257/Math.max(Math.abs(c),Math.abs(s));
 const radius=Math.hypot(x,z),d=Math.max(0,radius-inner),t=Math.min(1,d/(2400-inner));
 const ridge=Math.max(0,Math.sin(a*3+.8)*.42+Math.sin(a*5-.3)*.30+Math.sin(a*11+radius*.008)*.22);
 // Organic low foothills and valley relief, continuous from the exact base grid to the skyline.
 const rolling=7.0*Math.sin(x*.010+Math.sin(z*.007)*1.15)+5.5*Math.sin(z*.014+x*.006)+2.4*Math.sin(x*.026-z*.019);
 const base=-5+ridge*46*Math.sin(t*Math.PI*.82)+rolling*Math.min(1,d/110);
 const edge=v5Ground(c*inner,s*inner)-.18,h=T.MathUtils.smoothstep(d,0,58);
 return T.MathUtils.lerp(edge,base,h);
}
function novaraSkirt(root,maps){
 const rings=38,N=200,verts=[],idx=[];
 for(let r=0;r<=rings;r++)for(let i=0;i<=N;i++){
  const a=i/N*Math.PI*2,c=Math.cos(a),s=Math.sin(a),inner=257/Math.max(Math.abs(c),Math.abs(s)),t=r/rings;
  const radius=inner+(2400-inner)*Math.pow(t,1.60),x=c*radius,z=s*radius;
  verts.push(x,novaraOuterHeight(x,z),z);
 }
 for(let r=0;r<rings;r++)for(let i=0;i<N;i++){const a=r*(N+1)+i,b=a+N+1;idx.push(a,a+1,b,b,a+1,b+1);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals();
 const m=new T.MeshStandardMaterial({color:0x58674c,roughness:.96,metalness:0,side:T.DoubleSide});novaraMaterialDetail(m,'terrain',maps);
 const mesh=new T.Mesh(geo,m);mesh.name='NovaraCity continuous skyline ground';mesh.receiveShadow=true;root.add(mesh);return mesh;
}
// Photogrammetry terrain models are open along their survey perimeter. Build a
// continuous descending earth apron underneath their actual sampled outline,
// rather than leaving a black underside visible in aerial/reel cameras.
function novaraLandmarkApron(root,group,config,maps){
 if(config.file==='novara_waterfall')return null;
 const N=96,bins=Array(N).fill(null),p=new T.Vector3(),c=new T.Vector2(config.x,config.z);
 group.updateMatrixWorld(true);
 group.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position;
  for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);
   const dx=p.x-c.x,dz=p.z-c.y,r=Math.hypot(dx,dz),k=Math.floor(((Math.atan2(dz,dx)+Math.PI*2)%(Math.PI*2))/(Math.PI*2)*N);
   if(!bins[k]||r>bins[k].r)bins[k]={r,x:p.x,y:p.y,z:p.z};
  }
 });
 if(bins.filter(Boolean).length<N*.7)return null;
 for(let i=0;i<N;i++)if(!bins[i]){let j=1;while(!bins[(i+j)%N])j++;bins[i]={...bins[(i+j)%N]};}
 const verts=[],idx=[];
 for(let ring=0;ring<3;ring++)for(let i=0;i<N;i++){
  const p=bins[i],dx=p.x-c.x,dz=p.z-c.y,rr=Math.hypot(dx,dz)||1,t=ring/2,add=config.width*.075*t;
  let x=p.x+dx/rr*add,z=p.z+dz/rr*add;
  // Never change playable geometry, even when an apron reaches toward the map.
  if(Math.abs(x)<260.5&&Math.abs(z)<260.5){if(Math.abs(x)>Math.abs(z))x=Math.sign(x)*260.5;else z=Math.sign(z)*260.5;}
  const floor=novaraOuterHeight(x,z)-.55,top=p.y-.85;
  verts.push(x,ring===0?Math.max(floor,top):T.MathUtils.lerp(Math.max(floor,top),floor,t),z);
 }
 for(let r=0;r<2;r++)for(let i=0;i<N;i++){let j=(i+1)%N,a=r*N+i,b=r*N+j;idx.push(a,b,a+N,b,b+N,a+N);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(idx);geo.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({color:0x474d35,roughness:.96,metalness:0,side:T.DoubleSide});novaraMaterialDetail(mat,'terrain',maps);
 const mesh=new T.Mesh(geo,mat);mesh.name='Novara grounded mountain apron • '+config.file;mesh.receiveShadow=true;root.add(mesh);return mesh;
}
function novaraPlaceAsset(root,gltf,config){
 const obj=gltf.scene,group=new T.Group();group.name=config.role;group.add(obj);
 let b=new T.Box3().setFromObject(group),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
 if(!Number.isFinite(size.x)||size.x<.001||size.z<.001)throw Error('Invalid landmark bounds '+config.file);
 obj.position.sub(center);obj.position.y+=size.y/2; // exact base at y=0
 group.scale.setScalar(config.width/Math.max(size.x,size.z));group.scale.y*=config.vertical||1;group.rotation.y=config.yaw;group.position.set(config.x,config.bottom,config.z);
 const converted=new Map();obj.traverse(o=>{if(!o.isMesh)return;const old=o.material;
  if(old.isMeshBasicMaterial){
   if(!converted.has(old))converted.set(old,new T.MeshStandardMaterial({name:old.name,color:old.color,map:old.map,roughness:/water/i.test(old.name)?.24:.91,metalness:0,side:old.side}));
   o.material=converted.get(old);
  }
  if(config.file==='hero_mountain'){
   // Preserve photographic albedo/normal/roughness while avoiding the
   // dark baked-occlusion band on the lower mountain ridge.
   if(!converted.has(old)){const m=old.clone();m.aoMapIntensity=.35;m.roughness=.92;m.envMapIntensity=1.05;converted.set(old,m);}
   o.material=converted.get(old);
  }
  o.castShadow=false;o.receiveShadow=true;
  if(o.material.map){o.material.map.anisotropy=isMobile?1:Math.min(8,renderer.capabilities.getMaxAnisotropy());}
 });
 root.add(group);group.updateMatrixWorld(true);return group;
}
async function novaraLandmarks(root,trees,maps){
 novaraSkirt(root,maps);
 // One distinct photogrammetric mesh per skyline; no landmark cloning.
 for(const config of novaraAssets){
  const g=await loadModelDX('./models/'+config.file+'.glb');
  const group=novaraPlaceAsset(root,g,config);novaraLandmarkApron(root,group,config,maps);
 }
 // The user approved reusing the photographic asset; replace the old
 // cotton-candy-shaped cherry and maple canopies rather than leaving them
 // around the city as repeated white primitive shapes.
 await novaraInstallBroadleaf(root,trees,maps);
}
function novaraExistingLamps(root){
 root.updateMatrixWorld(true);const p=new T.Vector3();
 root.traverse(o=>{if(o.isMesh&&o.material?.name==='UMAR warm streetlight emissive'){
  new T.Box3().setFromObject(o).getCenter(p);v5LampPositions.push(p.clone());
 }});
 if(!isMobile)for(let i=0;i<5;i++){const l=new T.PointLight(0xffd3a0,15,15,2);l.visible=false;v5Lights.push(l);world.add(l);}
 console.info('NOVARACITY original highway lights:',v5LampPositions.length);
}

// Photographic alpha-cutout understory. Scatter along the actual road edges
// rather than a uniform lawn; cluster density, size and orientation vary.
// Existing road collision data and asset files are never changed.
const novaraCoverTiles=[];
function novaraCoverPoints(data){
 const result=[],cells=new Set(),lakes=[[145,-145,69,69],[85,84,25.2,19.95],[204,83,26.25,19.95],[89,213,31.5,23.1]];
 function accept(x,z,seed,reference,maxSlope=.62){
  if(Math.abs(x)>257||Math.abs(z)>257||x<-30&&z>30)return;
  const y=v5Ground(x,z);
  if(!Number.isFinite(y)||Math.abs(y-reference)>2.5||x<-30&&z<-30&&y>35)return;
  if(lakes.some(([a,b,rx,rz])=>((x-a)/(rx+.65))**2+((z-b)/(rz+.65))**2<1.0))return;
  if(v5Water(x,z,y))return;
  for(const [dx,dz] of [[0,0],[.42,0],[-.42,0],[0,.42],[0,-.42]]){
   if(v5Road(x+dx,z+dz,y,2.6))return;
   if(Math.abs(v5Ground(x+dx,z+dz)-y)>maxSlope)return;
  }
  for(const b of v5ObstacleCells.get(v5Cell(x,z))||[])if(Math.abs(x-b[0])<b[2]+.24&&Math.abs(z-b[1])<b[3]+.24&&y+.65>b[4]&&y<b[5])return;
  const key=Math.floor(x/.42)+':'+Math.floor(z/.42);if(cells.has(key))return;cells.add(key);
  const r=novaraRand(seed,12),kind=r<.72?0:r<.82?1:r<.91?2:3;
  result.push({x,y:y-.015,z,seed,kind,angle:novaraRand(seed,15)*Math.PI*2,scale:.64+novaraRand(seed,16)*.83});
 }
 for(let k=0;k<data.roads.length;k++){
  const r=data.roads[k];if(r.type!=='asphalt'||r.name.includes('Sky Drive')||/highway/i.test(r.name))continue;
  for(let i=0;i+3<r.verts.length;i+=2){
   const a=r.verts[i],b=r.verts[i+1],c=r.verts[i+2],d=r.verts[i+3],length=Math.hypot((c[0]+d[0]-a[0]-b[0])/2,(c[2]+d[2]-a[2]-b[2])/2);
   if(length<.01)continue;
   const steps=Math.max(1,Math.ceil(length/1.35));
   for(let j=0;j<steps;j++)for(let side=0;side<2;side++)for(let band=0;band<2;band++){
    const seed=(Math.imul(k+1,48271)^Math.imul(i+1,8191)^Math.imul(j+1,262147)^Math.imul(side+1,62303)^Math.imul(band+1,524287))|0;
    const t=(j+novaraRand(seed,1))/steps,ax=a[0]+(c[0]-a[0])*t,az=a[2]+(c[2]-a[2])*t,bx=b[0]+(d[0]-b[0])*t,bz=b[2]+(d[2]-b[2])*t;
    const w=Math.hypot(ax-bx,az-bz)||1,ux=(ax-bx)/w,uz=(az-bz)/w,off=.75+band*1.7+novaraRand(seed,2)*1.3;
    const x=side?bx-ux*off:ax+ux*off,z=side?bz-uz*off:az+uz*off;
    const h=(a[1]+b[1]+(c[1]+d[1]-a[1]-b[1])*t)/2;
    // Sparse gaps like real verge patches, not even rows.
    if(novaraRand(seed,3)<.83)accept(x,z,seed,h);
   }
  }
 }
 for(let k=0;k<lakes.length;k++){
  const [a,b,rx,rz]=lakes[k];
  for(let i=0;i<Math.ceil(Math.PI*(rx+rz)*.9);i++)for(let row=0;row<2;row++){
   const seed=(Math.imul(k+1,41611)^Math.imul(i+1,986413)^Math.imul(row+1,8191))|0,t=(i+novaraRand(seed,5))*Math.PI*2/Math.ceil(Math.PI*(rx+rz)*.9);
   const off=1.2+row*1.9+novaraRand(seed,3)*1.6,x=a+Math.cos(t)*(rx+off),z=b+Math.sin(t)*(rz+off);
   if(novaraRand(seed,2)<.91)accept(x,z,seed,v5Ground(x,z));
  }
 }
 return result;
}
async function novaraGroundCover(root){
 const source=await loadModelDX('./models/grass_chunks.glb'),models=[];
 source.scene.updateMatrixWorld(true);
 source.scene.traverse(o=>{
  if(!o.isMesh||!(/rostlinka/.test(o.material?.name||'')))return;
  const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);g.computeBoundingBox();const b=g.boundingBox,c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3());
  g.translate(-c.x,-b.min.y,-c.z);
  // Normalize the three tiny companion plants to playable-scene scale.
  g.scale(.42/Math.max(s.y,.025),.42/Math.max(s.y,.025),.42/Math.max(s.y,.025));
  const material=o.material.clone();material.alphaTest=.38;material.transparent=false;material.depthWrite=true;material.side=T.DoubleSide;material.roughness=.93;material.metalness=0;material.color.setHex(0xd9dbcc);material.envMapIntensity=.42;
  models.push({g,material});
 });
 const pts=novaraCoverPoints(v5Data),tiles=new Map(),matrix=new T.Matrix4(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0),color=new T.Color(),position=new T.Vector3(),scale=new T.Vector3();
 for(const p of pts){
  if(isMobile&&novaraRand(p.seed,22)>.42)continue;
  const k=Math.floor(p.x/48)+':'+Math.floor(p.z/48)+':'+p.kind;
  if(!tiles.has(k))tiles.set(k,[]);tiles.get(k).push(p);
 }
 for(const ps of tiles.values()){
  const model=models[ps[0].kind];if(!model)continue;
  const mesh=new T.InstancedMesh(model.g,model.material,ps.length);mesh.name='Novara natural verge / shoreline plants';mesh.receiveShadow=true;mesh.castShadow=false;
  let cx=0,cz=0;
  ps.forEach((p,i)=>{
   const height=p.scale*(p.kind===0?1:.72);
   matrix.compose(position.set(p.x,p.y,p.z),q.setFromAxisAngle(axis,p.angle),scale.set(p.scale*(.75+novaraRand(p.seed,18)*.5),height,p.scale*(.81+novaraRand(p.seed,19)*.45)));
   mesh.setMatrixAt(i,matrix);
   color.setRGB(.72+novaraRand(p.seed,20)*.20,.77+novaraRand(p.seed,21)*.22,.64+novaraRand(p.seed,23)*.24);mesh.setColorAt(i,color);
   cx+=p.x;cz+=p.z;
  });
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();root.add(mesh);
  novaraCoverTiles.push({mesh,x:cx/ps.length,z:cz/ps.length});
 }
 console.info('NOVARACITY photographic plant placements:',pts.length,'in',novaraCoverTiles.length,'draw tiles');
}
function novaraCoverStep(cam,quality){
 const range=isMobile?48:quality===2?112:76;
 for(const b of novaraCoverTiles)b.mesh.visible=(b.x-cam.position.x)**2+(b.z-cam.position.z)**2<range*range&&cam.position.y<65;
}

// Actual user-provided pine: 3 geometric LODs, original four PBR maps,
// deterministic position-dependent crown deformation and varied height.
let novaraPineForest=null;
function novaraPinePlan(records,extraLimit=275){
 const pines=records.filter(r=>r.group.children.some(c=>c.material?.name?.startsWith('Pine •'))),result=[];
 for(const r of pines){
  const seed=r.group.userData.novaraTreeSeed|0;
  const height=r.size.y*(1.02+novaraRand(seed,24)*.36),width=height*(.80+novaraRand(seed,25)*.38);
  result.push({x:r.anchor.x,y:r.anchor.y,z:r.anchor.z,height,width,angle:novaraRand(seed,26)*Math.PI*2,seed,source:r.group});
 }
 const existing=result.slice(),added=[];const all=existing.slice();
 const lakes=[[145,-145,69,69],[85,84,25.2,19.95],[204,83,26.25,19.95],[89,213,31.5,23.1]];
 const lookouts=[[145,-233],[57,-145],[145,-57],[145,-91]];
 for(const r of existing){
  if(r.x<35||Math.abs(r.z)<35)continue;
  for(let j=0;j<5&&added.length<extraLimit;j++){
   const seed=(r.seed^Math.imul(j+1,16777619))|0,a=novaraRand(seed,31)*Math.PI*2,d=5.6+novaraRand(seed,32)*12.5,
    x=r.x+Math.cos(a)*d,z=r.z+Math.sin(a)*d;
   if(x<34||Math.abs(x)>253||Math.abs(z)>253||Math.abs(z)<34)continue;
   if(lakes.some(([u,v,rx,rz])=>((x-u)/(rx+5.0))**2+((z-v)/(rz+5.0))**2<1.0))continue;
   if(lookouts.some(([u,v])=>Math.hypot(x-u,z-v)<13))continue;
   const y=v5Ground(x,z);if(!Number.isFinite(y)||v5Water(x,z,y))continue;
   if(all.some(p=>Math.hypot(x-p.x,z-p.z)<4.8))continue;
   let clear=true;
   for(const [dx,dz] of [[0,0],[3.5,0],[-3.5,0],[0,3.5],[0,-3.5],[2.5,2.5],[-2.5,2.5],[2.5,-2.5],[-2.5,-2.5]]){
    if(v5Road(x+dx,z+dz,y,3.5)||Math.abs(v5Ground(x+dx,z+dz)-y)>4.2){clear=false;break;}
   }
   if(!clear)continue;
   for(const b of v5ObstacleCells.get(v5Cell(x,z))||[]){
    if(y+2<b[4]||y>b[5]+1)continue;
    if(Math.abs(x-b[0])<b[2]+2.8&&Math.abs(z-b[1])<b[3]+2.8){clear=false;break;}
   }
   if(!clear)continue;
   const height=8.5+novaraRand(seed,33)*10.5;
   const p={x,y:y-.01,z,height,width:height*(.76+novaraRand(seed,34)*.47),angle:novaraRand(seed,35)*Math.PI*2,seed,source:null};
   added.push(p);all.push(p);
  }
 }
 return {existing,added,all};
}
const novaraPineVertex=`
 varying float npSnow;varying float npUpper;varying float npHeight;
 `;
const novaraPineDeform=`
 #ifdef USE_INSTANCING
 float npSeed=fract(sin(dot(instanceMatrix[3].xz,vec2(.131,.317)))*4735.67);
 float npH=clamp(transformed.y,0.,1.05);
 float npAz=atan(transformed.z,transformed.x);
 float npCrown=1.+.11*sin(npAz*3.+npSeed*31.)*smoothstep(.10,.65,npH)+.10*sin(npH*22.+npSeed*17.);
 transformed.xz*=npCrown;
 transformed.xz+=vec2(sin(npSeed*27.),cos(npSeed*43.))*npH*npH*.032;
 npSnow=step(instanceMatrix[3].x,-30.)*step(instanceMatrix[3].z,-30.);
 npUpper=abs(normal.y);npHeight=npH;
 #else
 npSnow=0.;npUpper=0.;npHeight=0.;
 #endif
 `;
function novaraPineMaterial(source,leaf){
 const m=source.clone();m.envMapIntensity=.55;m.metalness=0;m.roughness=leaf?.87:.82;
 if(leaf){m.transparent=false;m.alphaTest=.37;m.depthWrite=true;m.side=T.DoubleSide;m.color.setHex(0xc9d8c8);}
 else{m.side=T.FrontSide;m.color.setHex(0xe6ddd2);}
 m.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+novaraPineVertex).replace('#include <begin_vertex>','#include <begin_vertex>\n'+novaraPineDeform);
  if(leaf)s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+novaraPineVertex)
   .replace('#include <map_fragment>',`#include <map_fragment>
   float frost=npSnow*clamp(.28+npUpper*.50+npHeight*.20,0.,.82);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.70,.76),frost);
   `);
 };
 m.customProgramCacheKey=()=>leaf?'novara-real-pine-needles':'novara-real-pine-bark';
 return m;
}
function novaraPineDepth(source,leaf){
 const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:leaf?source.map:null,alphaTest:leaf?.37:0,side:leaf?T.DoubleSide:T.FrontSide});
 m.onBeforeCompile=s=>{
  // Same silhouette deformation in the shadow map; no geometry mismatch.
  const code=novaraPineDeform.replace('npUpper=abs(normal.y);','npUpper=0.;');
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+novaraPineVertex).replace('#include <begin_vertex>','#include <begin_vertex>\n'+code);
 };
 m.customProgramCacheKey=()=>leaf?'novara-real-pine-shadow-leaf':'novara-real-pine-shadow-bark';
 return m;
}
async function novaraInstallPines(root,records){
 const source=await loadModelDX('./models/novara_pine_lods.glb'),levels=[];
 source.scene.updateMatrixWorld(true);
 for(let i=0;i<3;i++){
  const level=source.scene.getObjectByName('Pine_LOD'+i),parts=[];
  if(!level)throw Error('Missing pine geometric LOD '+i);
  level.traverse(o=>{if(o.isMesh){
   const leaf=/Pine_v2/i.test(o.material.name),geo=o.geometry.clone();geo.applyMatrix4(o.matrixWorld);geo.computeBoundingSphere();
   parts.push({geo,material:novaraPineMaterial(o.material,leaf),depth:novaraPineDepth(o.material,leaf),leaf});
  }});
  if(parts.length!==2||parts.filter(p=>p.leaf).length!==1)throw Error('Pine LOD must include bark and needles');
  levels.push(parts);
 }
 const plan=novaraPinePlan(records),pines=plan.all,meshes=[];
 // Collision-free placement is validated before a new tree is registered;
 // original tree colliders stay in their exact original locations.
 for(const p of plan.existing)p.source.removeFromParent();
 for(const p of plan.added){
  const radius=Math.max(.28,p.height*.022),b=[p.x,p.z,radius,radius,p.y,p.y+2.9];
  v5Insert(v5ObstacleCells,b,p.x-radius-3,p.z-radius-3,p.x+radius+3,p.z+radius+3);
 }
 const pos=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0);
 for(const p of pines){
  p.matrix=new T.Matrix4().compose(pos.set(p.x,p.y,p.z),q.setFromAxisAngle(axis,p.angle),scale.set(p.width,p.height,p.width*(.89+novaraRand(p.seed,37)*.22)));
  p.color=new T.Color().setRGB(.78+novaraRand(p.seed,38)*.21,.85+novaraRand(p.seed,39)*.14,.78+novaraRand(p.seed,40)*.18);
 }
 const batches=(i,count)=>{
  const parts=[];
  for(const p of levels[i]){
   const m=new T.InstancedMesh(p.geo,p.material,count);m.customDepthMaterial=p.depth;m.name='Novara realistic pine LOD '+i+(p.leaf?' needles':' bark');
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.castShadow=!isMobile&&i<2;m.receiveShadow=true;m.count=0;m.frustumCulled=true;
   root.add(m);parts.push(m);
  }
  return parts;
 };
 meshes.push(batches(0,10),batches(1,72));
 // Far forest is spatially batched so WebGL and planar mirror cameras
 // can independently cull invisible hillsides instead of drawing 646 trees.
 const far=new Map();
 for(const p of pines){
  const k=Math.floor(p.x/82)+':'+Math.floor(p.z/82);p.tile=k;
  if(!far.has(k))far.set(k,{capacity:0,trees:[]});far.get(k).capacity++;
 }
 for(const b of far.values())b.meshes=batches(2,b.capacity);
 meshes.push(Array.from(far.values()).flatMap(b=>b.meshes));
 novaraPineForest={pines,meshes,far,last:new T.Vector3(Infinity,Infinity,Infinity),quality:-1};
 novaraPineStep(camera,save.q);
 console.info('NOVARACITY realistic pines:',plan.existing.length,'replaced +',plan.added.length,'grounded dense forest trees');
}
function novaraPineStep(cam,quality){
 const f=novaraPineForest;if(!f)return;
 if(f.quality===quality&&f.last.distanceToSquared(cam.position)<5*5)return;
 f.last.copy(cam.position);f.quality=quality;const groups=[[],[],[]];
 const ranked=f.pines.map(p=>({p,d:(p.x-cam.position.x)**2+(p.y+p.height*.35-cam.position.y)**2+(p.z-cam.position.z)**2})).sort((a,b)=>a.d-b.d);
 let near=0,mid=0;
 for(const {p,d} of ranked){
  const l=!isMobile&&quality===2&&d<28**2&&near<10?(near++,0):
   d<(isMobile?36:quality===2?80:56)**2&&mid<(isMobile?22:72)?(mid++,1):2;
  groups[l].push(p);
 }
 function fill(ms,ps){
  for(const mesh of ms){
   mesh.count=ps.length;if(!mesh.count){mesh.visible=false;continue;}
   ps.forEach((p,j)=>{mesh.setMatrixAt(j,p.matrix);mesh.setColorAt(j,p.color);});
   mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   mesh.computeBoundingSphere();mesh.boundingSphere.radius+=2.2;mesh.visible=true;
  }
 }
 fill(f.meshes[0],groups[0]);fill(f.meshes[1],groups[1]);
 for(const b of f.far.values())b.trees.length=0;
 for(const p of groups[2])f.far.get(p.tile).trees.push(p);
 for(const b of f.far.values())fill(b.meshes,b.trees);
}

async function novaraInstallBroadleaf(root,records,maps){
 const config=[
  {file:'novara_cherry_variant',prefix:'Sakura •',name:'Textured Sakura',cherry:true},
  {file:'autumn_tree',prefix:'Maple •',name:'Detailed autumn maple',cherry:false}
 ];
 let total=0;
 for(const c of config){
  const trees=records.filter(r=>r.group.parent&&r.group.children.some(o=>o.material?.name?.startsWith(c.prefix)));
  if(!trees.length)continue;
  const model=await loadModelDX('./models/'+c.file+'.glb'),scene=model.scene;scene.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(scene),center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());center.y=bounds.min.y;
  const parts=[];
  scene.traverse(o=>{if(!o.isMesh)return;
   const geo=o.geometry.clone();geo.applyMatrix4(o.matrixWorld);geo.translate(-center.x,-center.y,-center.z);geo.scale(1/size.y,1/size.y,1/size.y);
   const leaf=c.cherry||o.material.name==='Leaves';const mat=o.material.clone();mat.roughness=.88;mat.metalness=0;mat.envMapIntensity=.55;mat.side=T.DoubleSide;
   if(!c.cherry){mat.color.setHex(leaf?0xb3763a:0x534137);novaraMaterialDetail(mat,leaf?'blossom':'bark',maps);}
   else{mat.color.setHex(0xf5edef);}
   parts.push({geo,mat});
  });
  if(!parts.length)throw Error('Missing broadleaf geometry '+c.file);
  const tiles=new Map(),m=new T.Matrix4(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0),pos=new T.Vector3(),scale=new T.Vector3(),color=new T.Color();
  for(const t of trees){
   const seed=t.group.userData.novaraTreeSeed|0,k=Math.floor(t.anchor.x/64)+':'+Math.floor(t.anchor.z/64);
   if(!tiles.has(k))tiles.set(k,[]);tiles.get(k).push({t,seed});
  }
  for(const ts of tiles.values())for(const p of parts){
   const mesh=new T.InstancedMesh(p.geo,p.mat,ts.length);mesh.name='Novara '+c.name;mesh.castShadow=!isMobile;mesh.receiveShadow=true;
   ts.forEach(({t,seed},i)=>{
    const h=t.size.y*(1.12+novaraRand(seed,41)*.40),w=h*(.69+novaraRand(seed,42)*.28),z=w*(.84+novaraRand(seed,43)*.29);
    m.compose(pos.copy(t.anchor),q.setFromAxisAngle(axis,novaraRand(seed,44)*Math.PI*2),scale.set(w,h,z));mesh.setMatrixAt(i,m);
    color.setRGB(.86+novaraRand(seed,45)*.14,.84+novaraRand(seed,46)*.16,.86+novaraRand(seed,47)*.14);mesh.setColorAt(i,color);
   });
   mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();root.add(mesh);
  }
  for(const t of trees)t.group.removeFromParent();total+=trees.length;
 }
 console.info('NOVARACITY textured broadleaf replacements:',total);
 return total;
}

// Grounding is based on the actual driving terrain, not mesh AABB alone.
// A small embedded foot avoids floating tree trunks on quantized slopes.
function novaraGroundTrees(records){
 let fixed=0,maxGap=0;
 for(const r of records){
  const a=r.anchor,g=v5Ground(a.x,a.z),gap=a.y-g;
  if(gap>.12)fixed++;
  maxGap=Math.max(maxGap,gap);a.y=Math.min(a.y,g)-.09;
  const cells=v5ObstacleCells.get(v5Cell(a.x,a.z))||[];
  for(const b of cells)if(b[2]<2&&b[3]<2&&Math.hypot(b[0]-a.x,b[1]-a.z)<1.8)b[4]=Math.min(b[4],a.y);
 }
 console.info('NOVARACITY tree ground corrections:',fixed,'max original gap',maxGap.toFixed(2),'m');
 return {fixed,maxGap};
}
function novaraGroundStructures(root,maps){
 root.updateMatrixWorld(true);let pillarVertices=0;
 const p=new T.Vector3(),q=new T.Vector3();
 root.traverse(o=>{
  if(!o.isMesh||!/support_pillars/i.test(o.parent?.name||''))return;
  const geo=o.geometry.clone(),old=geo.attributes.position,arr=new Float32Array(old.count*3),inverse=o.matrixWorld.clone().invert();
  for(let i=0;i<old.count;i++){
   p.fromBufferAttribute(old,i);q.copy(p).applyMatrix4(o.matrixWorld);
   if(q.y<.16){
    const y=Math.min(q.y,v5Ground(q.x,q.z)-.65);
    if(y<q.y-.001){q.y=y;p.copy(q).applyMatrix4(inverse);pillarVertices++;}
   }
   arr.set([p.x,p.y,p.z],3*i);
  }
  geo.setAttribute('position',new T.BufferAttribute(arr,3));geo.computeBoundingBox();geo.computeBoundingSphere();o.geometry=geo;
 });
 // Asphalt surfaces imported as top-only triangles get a dark, embedded
 // pavement shoulder underneath. The 5,544 drive triangles are unchanged.
 const pos=[],idx=[];
 for(const r of v5Data.roads){
  if(/Sky Drive|long entry\/exit|Grand lake crossing/.test(r.name))continue;
  for(let i=0;i+3<r.verts.length;i+=2)for(let side=0;side<2;side++){
   const a=r.verts[i+side],b=r.verts[i+2+side],ga=Math.min(a[1]-.17,v5Ground(a[0],a[2])-.12),gb=Math.min(b[1]-.17,v5Ground(b[0],b[2])-.12),n=pos.length/3;
   pos.push(a[0],a[1]-.02,a[2],b[0],b[1]-.02,b[2],b[0],gb,b[2],a[0],ga,a[2]);idx.push(n,n+1,n+2,n,n+2,n+3);
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({color:0x6b6a5f,roughness:.94,metalness:0,side:T.DoubleSide});novaraMaterialDetail(mat,'stone',maps);
 const fill=new T.Mesh(geo,mat);fill.name='Novara continuous embedded pavement foundations';fill.receiveShadow=true;root.add(fill);
 console.info('NOVARACITY grounded support foot vertices:',pillarVertices,'pavement foundation tris:',idx.length/3);
 return {pillarVertices,foundationTris:idx.length/3};
}

function novaraBarrierPlan(data){
 const out=[];
 for(const r of data.roads){
  const elevated=/Mega Sky Drive|long entry\/exit|Grand lake crossing/.test(r.name);
  const scenic=/Fuji alpine|Green forest|Three-lake grand|Lake perimeter forest|Western forest entrance/.test(r.name);
  if(!elevated&&!scenic)continue;
  for(let i=0;i+3<r.verts.length;i+=2)for(let side=0;side<2;side++){
   const a=r.verts[i+side],b=r.verts[i+2+side],op=r.verts[i+1-side],oq=r.verts[i+3-side],
    ux=a[0]-op[0],uz=a[2]-op[2],vx=b[0]-oq[0],vz=b[2]-oq[2],ul=Math.hypot(ux,uz)||1,vl=Math.hypot(vx,vz)||1,
    na=[ux/ul,uz/ul],nb=[vx/vl,vz/vl],mid=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],
    nx=(na[0]+nb[0])/2,nz=(na[1]+nb[1])/2;
   const drop=mid[1]-v5Ground(mid[0]+nx*2.5,mid[2]+nz*2.5);
   if(elevated&&!r.name.startsWith('Mega Sky Drive')&&drop<1.5)continue;
   if(scenic&&drop<.20&&mid[1]<5&&!v5Water(mid[0]+nx*4,mid[2]+nz*4,v5Ground(mid[0]+nx*4,mid[2]+nz*4)))continue;
   const offset=elevated?.34:.40;
   const p=[a[0]+na[0]*offset,a[1],a[2]+na[1]*offset],q=[b[0]+nb[0]*offset,b[1],b[2]+nb[1]*offset],len=Math.hypot(q[0]-p[0],q[2]-p[2]);
   if(len<.02)continue;
   const c=[(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2];
   // A merge, intersection or crossing road needs a real opening.
   if(v5Road(c[0],c[2],c[1],.65)||v5Road(c[0]+nx*.36,c[2]+nz*.36,c[1],.65))continue;
   const yaw=Math.atan2(q[0]-p[0],q[2]-p[2]);
   out.push({p,q,na,nb,c,nx,nz,len,yaw,style:elevated?'concrete':'steel',road:r.name,side});
  }
 }
 return out;
}
function novaraInsertWall(x,z,y,y2,yaw,halfWidth,halfLength){
 const b=[x,z,halfWidth,halfLength,y,y2,yaw],rx=Math.abs(Math.cos(yaw))*halfWidth+Math.abs(Math.sin(yaw))*halfLength+3,
 rz=Math.abs(Math.sin(yaw))*halfWidth+Math.abs(Math.cos(yaw))*halfLength+3;
 v5Insert(v5ObstacleCells,b,x-rx,z-rz,x+rx,z+rz);return b;
}
function novaraCrashBarriers(root,maps){
 const plan=novaraBarrierPlan(v5Data),families={concrete:{pos:[],idx:[]},steel:{pos:[],idx:[]}};
 const concrete=[[-.15,-.13],[.31,-.13],[.31,.27],[.14,.80],[-.08,.80],[-.16,.27]];
 const steel=[[-.07,.47],[-.03,.5],[-.11,.61],[-.03,.70],[-.11,.80],[-.03,.88],[.045,.86],[.02,.77],[.08,.70],[.02,.60],[.08,.52],[.025,.47]];
 const markers=[],posts=[],intervals=new Map();
 for(const r of plan){
  const f=families[r.style],profile=r.style==='concrete'?concrete:steel,n=f.pos.length/3,L=profile.length;
  for(const [p,no] of [[r.p,r.na],[r.q,r.nb]])for(const [off,h] of profile)f.pos.push(p[0]+no[0]*off,p[1]+h,p[2]+no[1]*off);
  for(let i=0;i<L;i++){const j=(i+1)%L;f.idx.push(n+i,n+j,n+L+i,n+j,n+L+j,n+L+i)}
  // Segment ends are sealed; small profile bevels catch soft sunlight.
  for(let i=1;i<L-1;i++){f.idx.push(n,n+i+1,n+i,n+L,n+L+i,n+L+i+1)}
  const key=r.road+r.side+r.style;let dist=intervals.get(key)??8;
  if(dist>=5.4){dist=0;markers.push(r);if(r.style==='steel')posts.push(r)}
  intervals.set(key,dist+r.len);
  novaraInsertWall(r.c[0],r.c[2],Math.min(r.p[1],r.q[1])-.15,Math.max(r.p[1],r.q[1])+.9,r.yaw,r.style==='concrete'?.24:.10,r.len/2+.015);
 }
 const materials={
  concrete:new T.MeshStandardMaterial({color:0x929a99,roughness:.86,metalness:.03,side:T.DoubleSide}),
  steel:new T.MeshStandardMaterial({color:0x85949b,roughness:.34,metalness:.84,envMapIntensity:.94,side:T.DoubleSide})
 };
 novaraMaterialDetail(materials.concrete,'building',maps);
 for(const k of Object.keys(families)){
  const f=families[k];if(!f.idx.length)continue;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(f.pos,3));g.setIndex(f.idx);g.computeVertexNormals();
  const mesh=new T.Mesh(g,materials[k]);mesh.name='Novara modern '+k+' roadside crash barrier';mesh.castShadow=!isMobile;mesh.receiveShadow=true;root.add(mesh);
 }
 // Retire only the source visual glass and posts on these elevated roads;
 // the original GLB asset and its exact drive surfaces remain untouched.
 const retired=[];root.traverse(o=>{if(o.isMesh&&/Safety_glass|glass_barrier/.test(o.parent?.name||''))retired.push(o)});
 for(const o of retired)o.removeFromParent();
 const postMat=new T.MeshStandardMaterial({color:0x49545a,roughness:.49,metalness:.78}),refMat=new T.MeshStandardMaterial({color:0xf1e9d3,roughness:.19,metalness:.33,emissive:0xffd79b,emissiveIntensity:.30});
 const reflector=new T.InstancedMesh(new T.BoxGeometry(.055,.115,.19),refMat,markers.length);
 const support=new T.InstancedMesh(new T.BoxGeometry(.12,1,.12),postMat,posts.length),matrix=new T.Matrix4(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0),p=new T.Vector3(),s=new T.Vector3();
 markers.forEach((r,i)=>reflector.setMatrixAt(i,matrix.compose(p.set(r.c[0]-r.nx*.16,r.c[1]+.78,r.c[2]-r.nz*.16),q.setFromAxisAngle(axis,r.yaw),s.set(1,1,1))));
 posts.forEach((r,i)=>{
  const ground=v5Ground(r.c[0],r.c[2]),low=Math.min(r.c[1]-.25,ground-.16),height=r.c[1]+.85-low;
  support.setMatrixAt(i,matrix.compose(p.set(r.c[0]+r.nx*.07,low+height*.5,r.c[2]+r.nz*.07),q.setFromAxisAngle(axis,r.yaw),s.set(1,height,1)));
 });
 for(const o of [reflector,support]){o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();o.receiveShadow=true;o.castShadow=!isMobile;root.add(o);}
 console.info('NOVARACITY modern barriers:',plan.length,'segments;',markers.length,'safety reflectors;',retired.length,'legacy glass panels retired');
 return plan;
}

const novaraTrafficLights=[],novaraIntersections=[];let novaraSignalTime=0;
function novaraSignalColor(axis,phase,t){
 const cycle=(t+phase*9)%48;
 if(cycle<20)return axis===0?2:0;
 if(cycle<23)return axis===0?1:0;
 if(cycle<24)return 0;
 if(cycle<44)return axis===1?2:0;
 if(cycle<47)return axis===1?1:0;
 return 0;
}
function novaraTrafficSignalPlan(){
 const intersections=[],poles=[];
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){
  const x=-208+i*42,z=208-j*42,phase=(i+j)%3;
  if(!v5Road(x,z,.1,.4))continue;
  const intersection={x,z,phase};intersections.push(intersection);
  // Each head faces its own approaching lane, positioned beyond the 12m
  // asphalt width and never in the driving surface.
  for(const [dx,dz,angle,axis] of [[7.7,7.7,0,0],[-7.7,-7.7,Math.PI,0],[7.7,-7.7,Math.PI/2,1],[-7.7,7.7,-Math.PI/2,1]]){
   const u=x+dx,w=z+dz,y=v5Ground(u,w);
   if(v5Road(u,w,y,1))continue;
   if((v5ObstacleCells.get(v5Cell(u,w))||[]).some(b=>b[2]>2&&Math.abs(u-b[0])<b[2]+.3&&Math.abs(w-b[1])<b[3]+.3&&y+3>b[4]&&y<b[5]))continue;
   poles.push({x:u,y:Math.max(y,.12)-.03,z:w,angle,axis,phase,intersection});
  }
 }
 return {intersections,poles};
}
function novaraInstallTrafficSignals(root){
 const plan=novaraTrafficSignalPlan();novaraIntersections.push(...plan.intersections);
 const metal=new T.MeshStandardMaterial({color:0x535e63,roughness:.35,metalness:.85}),black=new T.MeshStandardMaterial({color:0x161a1d,roughness:.58,metalness:.34}),
  lens=[0xe64636,0xf5ab2d,0x35df80],dark=[0x45160d,0x493411,0x103824];
 const matrix=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0),scale=new T.Vector3(1,1,1),v=new T.Vector3();
 function batch(geo,mat,records,offset,localYaw=0){
  const obj=new T.InstancedMesh(geo,mat,records.length);
  records.forEach((r,i)=>{v.set(offset[0],offset[1],offset[2]).applyAxisAngle(axis,r.angle);p.set(r.x+v.x,r.y+v.y,r.z+v.z);matrix.compose(p,q.setFromAxisAngle(axis,r.angle+localYaw),scale);obj.setMatrixAt(i,matrix)});
  obj.instanceMatrix.needsUpdate=true;obj.computeBoundingSphere();obj.castShadow=!isMobile;obj.receiveShadow=true;root.add(obj);return obj;
 }
 const poles=plan.poles;
 batch(new T.CylinderGeometry(.07,.105,4.2,12),metal,poles,[0,2.08,0]);
 batch(new T.CylinderGeometry(.19,.24,.16,16),metal,poles,[0,.062,0]);
 batch(new T.BoxGeometry(.31,.09,.32),metal,poles,[0,3.55,.12]);
 const housing=typeof RoundedBoxGeometry!=='undefined'?new RoundedBoxGeometry(.34,1.02,.28,3,.045):new T.BoxGeometry(.34,1.02,.28);
 batch(housing,black,poles,[0,3.79,.23]);
 const hood=new T.CylinderGeometry(.126,.126,.105,20,1,true);hood.rotateX(Math.PI/2);
 const disk=new T.CylinderGeometry(.096,.096,.04,24);disk.rotateX(Math.PI/2);
 for(let i=0;i<3;i++)batch(hood,black,poles,[0,4.085-i*.295,.418]);
 for(let phase=0;phase<3;phase++)for(let axisId=0;axisId<2;axisId++)for(let i=0;i<3;i++){
  const records=poles.filter(r=>r.phase===phase&&r.axis===axisId);if(!records.length)continue;
  const m=new T.MeshStandardMaterial({color:dark[i],emissive:lens[i],roughness:.18,metalness:.08,emissiveIntensity:0});
  batch(disk,m,records,[0,4.085-i*.295,.464]);novaraTrafficLights.push({m,phase,axis:axisId,i,onColor:lens[i],offColor:dark[i]});
 }
 for(const r of poles)novaraInsertWall(r.x,r.z,r.y,r.y+3.0,0,.13,.13);
 console.info('NOVARACITY modern traffic signal heads:',poles.length,'intersections:',plan.intersections.length);
 return plan;
}
function novaraTrafficSignalStep(dt){
 novaraSignalTime+=dt;
 for(const r of novaraTrafficLights){
  const active=novaraSignalColor(r.axis,r.phase,novaraSignalTime)===r.i;
  r.m.emissiveIntensity=active?2.5:0;r.m.color.setHex(active?r.onColor:r.offColor);
 }
}
function novaraSignalGap(b){
 const p=b.obj.position;if(p.y>3.5)return Infinity;
 const h=b.obj.rotation.y,fx=-Math.sin(h),fz=-Math.cos(h),axis=Math.abs(fz)>Math.abs(fx)?0:1;
 let gap=Infinity;
 for(const s of novaraIntersections){
  const dx=s.x-p.x,dz=s.z-p.z,a=dx*fx+dz*fz,side=Math.abs(dx*fz-dz*fx);
  if(a>7&&a<40&&side<6.3&&novaraSignalColor(axis,s.phase,novaraSignalTime)!==2)gap=Math.min(gap,Math.max(0,a-3));
 }
 return gap;
}

// The source is a display-layout kit, not one assembled scene. Only one
// complete fence panel and the two chest pieces get selected and assembled.
function novaraScenicFencePlan(){
 const lakes=[[145,-145,69,69],[85,84,25.2,19.95],[204,83,26.25,19.95],[89,213,31.5,23.1]];
 function clear(x,z,y,r=.75){
  if(x<32||Math.abs(z)<33||Math.abs(x)>252||Math.abs(z)>252)return false;
  if(lakes.some(([u,v,rx,rz])=>((x-u)/(rx+r+.4))**2+((z-v)/(rz+r+.4))**2<1))return false;
  for(const [a,b] of [[0,0],[r,0],[-r,0],[0,r],[0,-r]])if(v5Road(x+a,z+b,y,1.7))return false;
  for(const b of v5ObstacleCells.get(v5Cell(x,z))||[]){
   if(y+1.6<b[4]||y>b[5]+.1)continue;
   const dx=x-b[0],dz=z-b[1],c=Math.cos(b[6]||0),s=Math.sin(b[6]||0);
   if(Math.abs(dx*c-dz*s)<b[2]+r&&Math.abs(dx*s+dz*c)<b[3]+r)return false;
  }
  return true;
 }
 for(const radius of [73.5,75.5,79,82])for(let i=0;i<96;i++){
  const a=i/96*Math.PI*2+Math.PI*.5,x=145+Math.cos(a)*radius,z=-145+Math.sin(a)*radius,dx=-Math.sin(a),dz=Math.cos(a),yaw=Math.atan2(-dz,dx);
  const panels=[];let ok=true;
  for(let j=-2;j<=2;j++){
   const u=x+dx*j*1.24,w=z+dz*j*1.24,y=v5Ground(u,w);
   if(!clear(u,w,y,.75)||Math.abs(y-v5Ground(x,z))>.38){ok=false;break;}
   panels.push({x:u,y:y-.09,z:w,yaw});
  }
  if(!ok)continue;
  const chest={x:x+Math.cos(a)*2.0+dx*2.4,z:z+Math.sin(a)*2.0+dz*2.4,yaw:yaw+.23};chest.y=v5Ground(chest.x,chest.z)-.045;
  if(!clear(chest.x,chest.z,chest.y,1.0))continue;
  return {panels,chest};
 }
 return null;
}
async function novaraInstallScenicKit(root){
 const plan=novaraScenicFencePlan();if(!plan){console.warn('No safe forest location for rustic kit');return null;}
 const model=await loadModelDX('./models/novara_fence_chest.glb'),src=model.scene;src.updateMatrixWorld(true);
 const fenceNames=new Set(['Wood_01_Wood_0','Wood_02_Wood_0','Wood_03_Wood_0','Wood_03001_Wood_0','Wood_03002_Wood_0']),
 chestNames=new Set(['Tampa_Tampa_0','Bau_Bau_0']);
 function assemble(names,width){
  const mesh=[],b=new T.Box3();src.traverse(o=>{if(o.isMesh&&names.has(o.name)){mesh.push(o);b.union(new T.Box3().setFromObject(o));}});
  if(mesh.length!==names.size)throw Error('Incomplete rustic fence/chest kit assembly');
  const c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3());c.y=b.min.y;const group=new T.Group(),k=width/s.x;
  for(const o of mesh){
   const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);g.translate(-c.x,-c.y,-c.z);g.scale(k,k,k);
   const mat=o.material.clone();mat.roughness=.86;mat.envMapIntensity=.48;const m=new T.Mesh(g,mat);m.castShadow=!isMobile;m.receiveShadow=true;group.add(m);
  }
  return group;
 }
 const panel=assemble(fenceNames,1.30),chest=assemble(chestNames,.88);
 for(const p of plan.panels){
  const obj=panel.clone();obj.position.set(p.x,p.y,p.z);obj.rotation.y=p.yaw;obj.name='Novara forest lookout • rustic timber fence';root.add(obj);
  novaraInsertWall(p.x,p.z,p.y,p.y+1.45,p.yaw+Math.PI/2,.09,.64);
 }
 chest.position.set(plan.chest.x,plan.chest.y,plan.chest.z);chest.rotation.y=plan.chest.yaw;chest.name='Novara forest lookout • original treasure chest';root.add(chest);
 novaraInsertWall(plan.chest.x,plan.chest.z,plan.chest.y,plan.chest.y+.6,plan.chest.yaw,.45,.24);
 console.info('NOVARACITY rustic scenic kit:',plan.panels.length,'wood panels and 1 chest at forest lakeside',plan.chest.x.toFixed(1),plan.chest.z.toFixed(1));
 return plan;
}
