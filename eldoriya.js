// Compact user-supplied V5. Independent from legacy circular-route and Maha city systems.
let v5Data=null,v5Root=null;
const v5SpawnNames=['Tokyo','River','Snow','Green','Sky'];
function v5Spawn(){return v5Data?.spawns[D.v5Spawn]||v5Data?.spawns.Tokyo||[-166,.16,218,0]}
const v5RoadCells=new Map(),v5ObstacleCells=new Map();
const v5Cell=(u,w)=>Math.floor(u/12)*65536+Math.floor(w/12);
function v5Insert(map,item,x0,z0,x1,z1){
  for(let i=Math.floor(x0/12);i<=Math.floor(x1/12);i++)for(let j=Math.floor(z0/12);j<=Math.floor(z1/12);j++){
    const k=i*65536+j;if(!map.has(k))map.set(k,[]);map.get(k).push(item);
  }
}
function v5Prepare(data){
  v5Data=data;v5RoadCells.clear();v5ObstacleCells.clear();
  for(const t of data.terrain){
    const bin=atob(t.height),b=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);
    t.grid=new Int16Array(b.buffer);
  }
  for(const r of data.roads)for(const f of r.tris){
    const [a,b,c]=f.map(i=>r.verts[i]),ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-uz*vx;
    if(Math.abs(det)<1e-8)continue;
    v5Insert(v5RoadCells,{a,ux,uz,vx,vz,uy:b[1]-a[1],vy:c[1]-a[1],inv:1/det,type:r.type},Math.min(a[0],b[0],c[0]),Math.min(a[2],b[2],c[2]),Math.max(a[0],b[0],c[0]),Math.max(a[2],b[2],c[2]));
  }
  for(const b of data.obstacles){const [u,w,hx,hz]=b;v5Insert(v5ObstacleCells,b,u-hx-3,w-hz-3,u+hx+3,w+hz+3)}
}
function v5Ground(u,w){
  if(!v5Data)return 0;
  for(const t of v5Data.terrain){
    const dx=u-t.x,dz=-w-t.y,n=t.n;
    if(dx<0||dz<0||dx>n-1||dz>n-1)continue;
    const i=Math.min(n-2,Math.floor(dx)),j=Math.min(n-2,Math.floor(dz)),a=dx-i,b=dz-j,k=j*n+i,g=t.grid;
    // Same grid as the Blender source, centimeter precision, bilinear surface.
    return ((1-a)*(1-b)*g[k]+a*(1-b)*g[k+1]+(1-a)*b*g[k+n]+a*b*g[k+n+1])*.01;
  }
  for(const a of v5Data.meadows||[])if(u>=a[0]&&w>=a[1]&&u<=a[2]&&w<=a[3])return a[4];
  return u<=-30&&u>=-260&&w>=30&&w<=260?-.02:-.3;
}
function v5Road(u,w,h,range=1.4){
  let best=null,dist=range;
  for(const t of v5RoadCells.get(v5Cell(u,w))||[]){
    const du=u-t.a[0],dw=w-t.a[2],a=(du*t.vz-dw*t.vx)*t.inv,b=(dw*t.ux-du*t.uz)*t.inv;
    if(a<-.0001||b<-.0001||a+b>1.0001)continue;
    const y=t.a[1]+a*t.uy+b*t.vy,d=Math.abs(h-y);
    if(d<=dist){best={y,type:t.type};dist=d}
  }
  return best;
}
function v5Height(u,w,h=0,range=.65){
  const g=v5Ground(u,w),r=v5Road(u,w,h,Math.max(range,.65));
  if(r&&r.y>=g-.3)return r.y;
  // Keep a wheel on its deck edge rather than tipping down an elevated bridge.
  if(h-g>3&&h>8)return h;
  return g;
}
function v5Surface(u,w,h=0){
  return v5Road(u,w,h,1.2)?.type||((u< -30&&w< -30)?'snow':'dirt');
}
function v5Water(u,w,g){
  return [[145,-145,69,69,.65],[85,84,25.2,19.95,.4],[204,83,26.25,19.95,.4],[89,213,31.5,23.1,.4]].some(([a,b,rx,rz,h])=>g<h-.14&&((u-a)/rx)**2+((w-b)/rz)**2<.98);
}
function v5FollowDeck(){
  if(!v5Data)return;
  const h=state.elevation,r=v5Road(x,z,h,1.2),g=v5Ground(x,z),s=r&&r.y>=g-.3;
  const y=s?r.y:g;
  if(!s&&v5Water(x,z,g)||Math.abs(x)>258||Math.abs(z)>258||Math.abs(y-h)>1.65&&(h>3||y-h>1.65)){
    x=state.supportX;z=state.supportZ;v*= -.13;impact.vx=impact.vz=0;
    if(!state.contact)challenge.collide();state.contact=true;state.hit=1;return;
  }
  state.elevation=y;state.onStreet=!!s;state.supportX=x;state.supportZ=z;
}
function v5Contacts(){
  for(const b of v5ObstacleCells.get(v5Cell(x,z))||[]){
    if(state.elevation+1.5<b[4]||state.elevation>b[5]+.3)continue;
    resolveContact(boxAt(b[0],b[1],b[6]||0,b[2],b[3]));
  }
}
// Group repeated source tree meshes locally to reduce draw calls, while keeping the same tree shapes.
function v5BatchInstances(root){
  root.updateMatrixWorld(true);
  const groups=new Map();
  root.traverse(o=>{
    if(!o.isMesh||o.isWater||o.isInstancedMesh||!o.geometry||Array.isArray(o.material)||o.material?.name?.startsWith('Eldoriya • HDR freshwater'))return;
    const p=o.matrixWorld.elements,key=o.geometry.uuid+':'+o.material.uuid+':'+Math.floor(p[12]/100)+':'+Math.floor(p[14]/100);
    if(!groups.has(key))groups.set(key,[]);groups.get(key).push(o);
  });
  for(const meshes of groups.values()){
    if(meshes.length<3)continue;
    const src=meshes[0],batch=new T.InstancedMesh(src.geometry,src.material,meshes.length);
    batch.name='V5 instances · '+src.name;batch.receiveShadow=true;batch.castShadow=!isMobile;
    meshes.forEach((o,i)=>{batch.setMatrixAt(i,o.matrixWorld);o.removeFromParent()});
    batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();root.add(batch);
  }
}
// Combine small static details into nearby material batches. Quantized attributes
// are expanded only for batches that benefit from merging; terrain remains compressed.
function v5BatchStatic(root){
  root.updateMatrixWorld(true);
  const groups=new Map(),v=new T.Vector3(),b=new T.Vector3(),nmat=new T.Matrix3();
  root.traverse(o=>{
    if(!o.isMesh||o.isWater||o.isInstancedMesh||!o.geometry||Array.isArray(o.material)||o.material.transparent||o.material.transmission>0||o.material?.name?.startsWith('Eldoriya • HDR freshwater'))return;
    const g=o.geometry,p=g.attributes.position;
    if(!p||p.count>10000||!g.attributes.normal)return;
    if(Object.keys(g.attributes).some(k=>!['position','normal','color','uv'].includes(k)))return;
    if(!g.boundingBox)g.computeBoundingBox();
    g.boundingBox.getCenter(b).applyMatrix4(o.matrixWorld);
    const key=o.material.uuid+':'+Object.keys(g.attributes).sort().join(',')+':'+Math.floor(b.x/85)+':'+Math.floor(b.z/85);
    if(!groups.has(key))groups.set(key,[]);groups.get(key).push(o);
  });
  for(const meshes of groups.values()){
    if(meshes.length<3)continue;
    const geo=new T.BufferGeometry(),keys=Object.keys(meshes[0].geometry.attributes);
    const count=meshes.reduce((n,o)=>n+o.geometry.attributes.position.count,0);
    const idxCount=meshes.reduce((n,o)=>n+(o.geometry.index?.count||o.geometry.attributes.position.count),0);
    const attrs=Object.fromEntries(keys.map(k=>[k,new Float32Array(count*meshes[0].geometry.attributes[k].itemSize)]));
    const index=count>65535?new Uint32Array(idxCount):new Uint16Array(idxCount);
    let offset=0,ii=0;
    for(const o of meshes){
      const g=o.geometry,p=g.attributes.position,n=p.count;nmat.getNormalMatrix(o.matrixWorld);
      for(const k of keys){
        const a=g.attributes[k],out=attrs[k],size=a.itemSize;
        for(let i=0;i<n;i++){
          let off=(offset+i)*size;
          if(k==='position'||k==='normal'){
            v.fromBufferAttribute(a,i);
            if(k==='position')v.applyMatrix4(o.matrixWorld);else v.applyMatrix3(nmat).normalize();
            out.set([v.x,v.y,v.z],off);
          }else{out[off]=a.getX(i);out[off+1]=a.getY(i);if(size>2)out[off+2]=a.getZ(i);if(size>3)out[off+3]=a.getW(i)}
        }
      }
      for(let i=0;i<(g.index?.count||n);i++)index[ii++]=offset+(g.index?g.index.getX(i):i);
      offset+=n;o.removeFromParent();
    }
    for(const k of keys)geo.setAttribute(k,new T.BufferAttribute(attrs[k],meshes[0].geometry.attributes[k].itemSize));
    geo.setIndex(new T.BufferAttribute(index,1));geo.computeBoundingSphere();
    const m=new T.Mesh(geo,meshes[0].material);m.name='V5 static batch';m.castShadow=!isMobile;m.receiveShadow=true;root.add(m);
  }
}
async function installV5(){
  const [gltf,response]=await Promise.all([loadModelDX('./models/NovaraCity.glb'),fetch('./maps/NovaraCity.json')]);
  if(!response.ok)throw Error('Missing NovaraCity collision data');
  v5Prepare(await response.json());
  v5Root=gltf.scene;v5Root.name='NovaraCity';
  const gravel=mapsDX.road;
  gravel.colorSpace=T.SRGBColorSpace;gravel.wrapS=gravel.wrapT=T.RepeatWrapping;gravel.anisotropy=isMobile?1:4;
  const asphaltMats=new Map(),surfaceMats=new Map();
  const novaraMaps=await novaraSurfaceTextures();
  const novaraTrees=novaraVaryTrees(v5Root);
  novaraGroundTrees(novaraTrees);

  v5Root.updateMatrixWorld(true);
  v5Root.traverse(o=>{
    if(!o.isMesh)return;
    o.receiveShadow=true;o.castShadow=!isMobile&&!o.material?.name?.includes('Grass blade');
    const matName=o.material?.name||'';
    if(!surfaceMats.has(o.material)){
      if(matName.startsWith('Water •'))surfaceMats.set(o.material,v5WaterMaterial(o.material));
      else if(matName.startsWith('Windows •')){const m=o.material.clone();m.emissive.setHex(0xffb36d);m.emissiveIntensity=.55;m.roughness=.15;m.metalness=.3;surfaceMats.set(o.material,m);}
      else if(/^(Facade|Architectural glass|Charcoal coated steel|Concrete)/.test(matName)){
        const m=o.material.clone(),glass=matName.startsWith('Architectural glass');
        m.roughness=glass?.10:matName.startsWith('Charcoal')?.45:.79;
        m.metalness=glass?.55:matName.startsWith('Charcoal')?.42:.02;m.envMapIntensity=glass?1.15:.68;surfaceMats.set(o.material,m);
      }
    }
    if(surfaceMats.has(o.material))o.material=surfaceMats.get(o.material);
    if(matName.startsWith('Water •')){o.castShadow=false;o.receiveShadow=true;}
    if(o.material?.name?.startsWith('Asphalt')){
      // World-space planar road UVs (Blender source has procedural asphalt).
      {
        o.geometry=o.geometry.clone();const p=o.geometry.attributes.position,uv=new Float32Array(p.count*2),v=new T.Vector3();
        for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);uv[i*2]=v.x/6;uv[i*2+1]=v.z/6}
        o.geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
      }
      if(!asphaltMats.has(o.material)){const m=o.material.clone();m.map=gravel;m.normalMap=mapsDX.normal;m.roughnessMap=mapsDX.rough;m.normalScale.setScalar(.52);m.roughness=.83;m.metalness=0;m.envMapIntensity=.68;m.color.setHex(0x9b9b9b);v5WetAsphalt(m);asphaltMats.set(o.material,m)}
      o.material=asphaltMats.get(o.material);
    }
  });
  novaraApplyMaterials(v5Root,novaraMaps);
  novaraGroundStructures(v5Root,novaraMaps);
  await novaraLandmarks(v5Root,novaraTrees,novaraMaps);
  await novaraInstallPines(v5Root,novaraTrees);
  await novaraGroundCover(v5Root);
  novaraCrashBarriers(v5Root,novaraMaps);
  novaraInstallTrafficSignals(v5Root);
  await novaraInstallScenicKit(v5Root);
  novaraExistingLamps(v5Root);
  if(!isMobile)v5MakePlanarWater(v5Root);
  v5BatchInstances(v5Root);v5BatchStatic(v5Root);world.add(v5Root);
  console.info('NOVARACITY READY:',v5Data.roads.length,'road surfaces,',v5Data.terrain.length,'terrain grids');
}
function v5Radar(c,showCar=false){
  const g=c.getContext('2d'),scale=c.width/260;
  g.setTransform(scale,0,0,scale,0,0);g.clearRect(0,0,260,260);
  g.fillStyle='#355448';g.fillRect(12,12,236,236);
  g.fillStyle='#8398a1';g.fillRect(12,12,104,104);
  g.fillStyle='#4b5963';g.fillRect(12,144,104,104);
  g.fillStyle='#506f43';g.fillRect(144,144,104,104);
  g.strokeStyle='#b2c5ca';g.lineCap='round';
  g.save();g.translate(130,130);g.scale(.44,.44);
  const roads=v5Data?.roads||v5PreviewRoads;
  for(const r of roads){
    const vs=r.verts;if(!vs?.length)continue;
    g.beginPath();for(let i=0;i<vs.length;i+=2){const a=vs[i],b=vs[i+1];g.lineTo((a[0]+b[0])/2,(a[2]+b[2])/2)}
    if(r.closed)g.closePath();
    g.strokeStyle=r.name.includes('Sky Drive')?'#ffd08c':'#d9e4e9';g.lineWidth=r.width*.54;g.stroke();
  }
  if(showCar){g.translate(x,z);g.rotate(-yaw);g.fillStyle='#d3ff67';g.strokeStyle='#17243b';g.lineWidth=3;g.beginPath();g.moveTo(0,-23);g.lineTo(-13,15);g.lineTo(0,8);g.lineTo(13,15);g.closePath();g.fill();g.stroke()}
  g.restore();
}
const v5PreviewRoads=[{"name":"Ground link 0 -260 \u2022 Drive surface","verts":[[6.0,0,260.0],[-6.0,0,260.0],[6.0,0,-260.0],[-6.0,0,-260.0]],"closed":false,"width":12},{"name":"Ground link -260 0 \u2022 Drive surface","verts":[[-260.0,0,6.0],[-260.0,0,-6.0],[260.0,0,6.0],[260.0,0,-6.0]],"closed":false,"width":12},{"name":"Ground link -124 -30 \u2022 Drive surface","verts":[[-118.0,0,30.0],[-130.0,0,30.0],[-118.0,0,-0.0],[-130.0,0,-0.0]],"closed":false,"width":12},{"name":"Ground link -30 -124 \u2022 Drive surface","verts":[[-30.0,0,130.0],[-30.0,0,118.0],[0.0,0,130.0],[0.0,0,118.0]],"closed":false,"width":12},{"name":"Ground link 0 77 \u2022 Drive surface","verts":[[0.0,0,-71.0],[0.0,0,-83.0],[30.0,0,-71.0],[30.0,0,-83.0]],"closed":false,"width":12},{"name":"Ground link 0 145 \u2022 Drive surface","verts":[[0.0,0,-139.0],[0.0,0,-151.0],[30.0,0,-139.0],[30.0,0,-151.0]],"closed":false,"width":12},{"name":"Ground link -30 78 \u2022 Drive surface","verts":[[-30.0,0,-72.0],[-30.0,0,-84.0],[0.0,0,-72.0],[0.0,0,-84.0]],"closed":false,"width":12},{"name":"Ground link 0 -145 \u2022 Drive surface","verts":[[0.0,0,151.0],[0.0,0,139.0],[30.0,0,151.0],[30.0,0,139.0]],"closed":false,"width":12},{"name":"Ground link 145 -30 \u2022 Drive surface","verts":[[151.0,0,30.0],[139.0,0,30.0],[151.0,0,-0.0],[139.0,0,-0.0]],"closed":false,"width":12},{"name":"Tokyo N-S -250 \u2022 Drive surface","verts":[[-244.0,0,260.0],[-256.0,0,260.0],[-244.0,0,30.0],[-256.0,0,30.0]],"closed":false,"width":12},{"name":"Tokyo N-S -208 \u2022 Drive surface","verts":[[-202.0,0,260.0],[-214.0,0,260.0],[-202.0,0,30.0],[-214.0,0,30.0]],"closed":false,"width":12},{"name":"Tokyo N-S -166 \u2022 Drive surface","verts":[[-160.0,0,260.0],[-172.0,0,260.0],[-160.0,0,30.0],[-172.0,0,30.0]],"closed":false,"width":12},{"name":"Tokyo N-S -124 \u2022 Drive surface","verts":[[-118.0,0,260.0],[-130.0,0,260.0],[-118.0,0,30.0],[-130.0,0,30.0]],"closed":false,"width":12},{"name":"Tokyo N-S -82 \u2022 Drive surface","verts":[[-76.0,0,260.0],[-88.0,0,260.0],[-76.0,0,30.0],[-88.0,0,30.0]],"closed":false,"width":12},{"name":"Tokyo N-S -40 \u2022 Drive surface","verts":[[-34.0,0,260.0],[-46.0,0,260.0],[-34.0,0,30.0],[-46.0,0,30.0]],"closed":false,"width":12},{"name":"Tokyo E-W -250 \u2022 Drive surface","verts":[[-260.0,0,256.0],[-260.0,0,244.0],[-30.0,0,256.0],[-30.0,0,244.0]],"closed":false,"width":12},{"name":"Tokyo E-W -208 \u2022 Drive surface","verts":[[-260.0,0,214.0],[-260.0,0,202.0],[-30.0,0,214.0],[-30.0,0,202.0]],"closed":false,"width":12},{"name":"Tokyo E-W -166 \u2022 Drive surface","verts":[[-260.0,0,172.0],[-260.0,0,160.0],[-30.0,0,172.0],[-30.0,0,160.0]],"closed":false,"width":12},{"name":"Tokyo E-W -124 \u2022 Drive surface","verts":[[-260.0,0,130.0],[-260.0,0,118.0],[-30.0,0,130.0],[-30.0,0,118.0]],"closed":false,"width":12},{"name":"Tokyo E-W -82 \u2022 Drive surface","verts":[[-260.0,0,88.0],[-260.0,0,76.0],[-30.0,0,88.0],[-30.0,0,76.0]],"closed":false,"width":12},{"name":"Tokyo E-W -40 \u2022 Drive surface","verts":[[-260.0,0,46.0],[-260.0,0,34.0],[-30.0,0,46.0],[-30.0,0,34.0]],"closed":false,"width":12},{"name":"Lake perimeter forest trail \u2022 Drive surface","verts":[[238.5,0,-145.0],[227.5,0,-145.0],[237.8,0,-156.1],[226.9,0,-154.8],[235.9,0,-167.1],[225.2,0,-164.5],[232.6,0,-177.7],[222.3,0,-173.8],[228.1,0,-187.9],[218.3,0,-182.8],[222.4,0,-197.4],[213.3,0,-191.2],[215.6,0,-206.2],[207.3,0,-199.0],[207.9,0,-214.2],[200.5,0,-206.0],[199.2,0,-221.2],[192.8,0,-212.2],[189.8,0,-227.1],[184.6,0,-217.4],[179.7,0,-231.8],[175.7,0,-221.6],[169.2,0,-235.3],[166.4,0,-224.7],[158.3,0,-237.5],[156.7,0,-226.6],[147.2,0,-238.5],[146.9,0,-227.5],[136.1,0,-238.1],[137.2,0,-227.1],[125.1,0,-236.4],[127.4,0,-225.6],[114.4,0,-233.4],[118.0,0,-223.0],[104.1,0,-229.1],[108.9,0,-219.2],[94.5,0,-223.7],[100.4,0,-214.4],[85.5,0,-217.1],[92.5,0,-208.6],[77.3,0,-209.5],[85.3,0,-201.9],[70.2,0,-201.0],[79.0,0,-194.4],[64.0,0,-191.8],[73.6,0,-186.2],[59.1,0,-181.8],[69.2,0,-177.5],[55.3,0,-171.3],[65.8,0,-168.2],[52.8,0,-160.5],[63.7,0,-158.7],[51.6,0,-149.4],[62.6,0,-148.9],[51.7,0,-138.3],[62.7,0,-139.1],[53.2,0,-127.3],[64.0,0,-129.4],[55.9,0,-116.6],[66.4,0,-119.9],[60.0,0,-106.2],[70.0,0,-110.7],[65.2,0,-96.3],[74.5,0,-102.1],[71.5,0,-87.2],[80.2,0,-94.0],[78.9,0,-78.9],[86.7,0,-86.7],[87.2,0,-71.5],[94.0,0,-80.2],[96.3,0,-65.2],[102.1,0,-74.5],[106.2,0,-60.0],[110.7,0,-70.0],[116.6,0,-55.9],[119.9,0,-66.4],[127.3,0,-53.2],[129.4,0,-64.0],[138.3,0,-51.7],[139.1,0,-62.7],[149.4,0,-51.6],[148.9,0,-62.6],[160.5,0,-52.8],[158.7,0,-63.7],[171.3,0,-55.3],[168.2,0,-65.8],[181.8,0,-59.1],[177.5,0,-69.2],[191.8,0,-64.0],[186.2,0,-73.6],[201.0,0,-70.2],[194.4,0,-79.0],[209.5,0,-77.3],[201.9,0,-85.3],[217.1,0,-85.5],[208.6,0,-92.5],[223.7,0,-94.5],[214.4,0,-100.4],[229.1,0,-104.1],[219.2,0,-108.9],[233.4,0,-114.4],[223.0,0,-118.0],[236.4,0,-125.1],[225.6,0,-127.4],[238.1,0,-136.1],[227.1,0,-137.2],[238.5,0,-142.8],[227.5,0,-143.1]],"closed":true,"width":11},{"name":"Western forest entrance \u2022 Drive surface","verts":[[29.9,0,-71.5],[30.1,0,-82.5],[30.8,0,-71.5],[31.0,0,-82.5],[31.8,0,-71.5],[32.1,0,-82.5],[32.9,0,-71.4],[33.3,0,-82.4],[34.2,0,-71.4],[34.6,0,-82.4],[35.7,0,-71.3],[36.1,0,-82.3],[37.2,0,-71.3],[37.6,0,-82.3],[38.9,0,-71.2],[39.2,0,-82.2],[40.6,0,-71.2],[40.9,0,-82.2],[42.4,0,-71.1],[42.6,0,-82.1],[44.2,0,-71.1],[44.4,0,-82.1],[46.1,0,-71.1],[46.2,0,-82.1],[47.9,0,-71.1],[47.9,0,-82.1],[49.8,0,-71.1],[49.7,0,-82.1],[51.6,0,-71.1],[51.4,0,-82.1],[53.5,0,-71.2],[53.0,0,-82.1],[55.2,0,-71.2],[54.6,0,-82.2],[57.0,0,-71.4],[56.0,0,-82.3],[58.6,0,-71.5],[57.4,0,-82.5],[60.5,0,-71.8],[58.8,0,-82.7],[62.3,0,-72.1],[60.4,0,-82.9],[64.2,0,-72.5],[62.0,0,-83.2],[66.1,0,-72.9],[63.6,0,-83.6],[67.9,0,-73.3],[65.3,0,-84.0],[69.7,0,-73.8],[67.0,0,-84.4],[71.5,0,-74.2],[68.6,0,-84.8],[73.2,0,-74.7],[70.3,0,-85.3],[74.9,0,-75.2],[71.8,0,-85.7],[76.5,0,-75.7],[73.4,0,-86.2],[78.0,0,-76.1],[74.8,0,-86.6],[79.4,0,-76.5],[76.2,0,-87.0],[80.6,0,-76.9],[77.5,0,-87.4],[81.7,0,-77.2],[78.6,0,-87.8],[82.6,0,-77.5],[79.7,0,-88.1],[83.4,0,-77.7],[80.6,0,-88.3]],"closed":false,"width":11},{"name":"Northern scenic exit \u2022 Drive surface","verts":[[150.5,0,-233.0],[139.5,0,-233.0],[150.5,0,-233.9],[139.5,0,-233.9],[150.5,0,-235.0],[139.5,0,-235.0],[150.5,0,-236.3],[139.5,0,-236.3],[150.5,0,-237.8],[139.5,0,-237.8],[150.5,0,-239.4],[139.5,0,-239.4],[150.5,0,-241.1],[139.5,0,-241.1],[150.5,0,-242.8],[139.5,0,-242.8],[150.5,0,-244.4],[139.5,0,-244.4],[150.5,0,-246.0],[139.5,0,-246.0],[150.5,0,-247.4],[139.5,0,-247.4],[150.5,0,-249.0],[139.5,0,-249.0],[150.5,0,-250.6],[139.5,0,-250.6],[150.5,0,-252.2],[139.5,0,-252.2],[150.5,0,-253.8],[139.5,0,-253.8],[150.5,0,-255.4],[139.5,0,-255.4],[150.5,0,-256.8],[139.5,0,-256.8],[150.5,0,-258.1],[139.5,0,-258.1],[150.5,0,-259.2],[139.5,0,-259.2],[150.5,0,-260.0],[139.5,0,-260.0]],"closed":false,"width":11},{"name":"Grand lake crossing \u2022 Drive surface","verts":[[30.0,0,-139.0],[30.0,0,-151.0],[34.0,0,-139.0],[34.0,0,-151.0],[38.0,0,-139.0],[38.0,0,-151.0],[42.0,0,-139.0],[42.0,0,-151.0],[46.0,0,-139.0],[46.0,0,-151.0],[50.0,0,-139.0],[50.0,0,-151.0],[54.0,0,-139.0],[54.0,0,-151.0],[58.0,0,-139.0],[58.0,0,-151.0],[62.0,0,-139.0],[62.0,0,-151.0],[66.0,0,-139.0],[66.0,0,-151.0],[70.0,0,-139.0],[70.0,0,-151.0],[74.0,0,-139.0],[74.0,0,-151.0],[78.0,0,-139.0],[78.0,0,-151.0],[82.0,0,-139.0],[82.0,0,-151.0],[86.0,0,-139.0],[86.0,0,-151.0],[90.0,0,-139.0],[90.0,0,-151.0],[94.0,0,-139.0],[94.0,0,-151.0],[98.0,0,-139.0],[98.0,0,-151.0],[102.0,0,-139.0],[102.0,0,-151.0],[106.0,0,-139.0],[106.0,0,-151.0],[110.0,0,-139.0],[110.0,0,-151.0],[114.0,0,-139.0],[114.0,0,-151.0],[118.0,0,-139.0],[118.0,0,-151.0],[122.0,0,-139.0],[122.0,0,-151.0],[126.0,0,-139.0],[126.0,0,-151.0],[130.0,0,-139.0],[130.0,0,-151.0],[134.0,0,-139.0],[134.0,0,-151.0],[138.0,0,-139.0],[138.0,0,-151.0],[142.0,0,-139.0],[142.0,0,-151.0],[146.0,0,-139.0],[146.0,0,-151.0],[150.0,0,-139.0],[150.0,0,-151.0],[154.0,0,-139.0],[154.0,0,-151.0],[158.0,0,-139.0],[158.0,0,-151.0],[162.0,0,-139.0],[162.0,0,-151.0],[166.0,0,-139.0],[166.0,0,-151.0],[170.0,0,-139.0],[170.0,0,-151.0],[174.0,0,-139.0],[174.0,0,-151.0],[178.0,0,-139.0],[178.0,0,-151.0],[182.0,0,-139.0],[182.0,0,-151.0],[186.0,0,-139.0],[186.0,0,-151.0],[190.0,0,-139.0],[190.0,0,-151.0],[194.0,0,-139.0],[194.0,0,-151.0],[198.0,0,-139.0],[198.0,0,-151.0],[202.0,0,-139.0],[202.0,0,-151.0],[206.0,0,-139.0],[206.0,0,-151.0],[210.0,0,-139.0],[210.0,0,-151.0],[214.0,0,-139.0],[214.0,0,-151.0],[218.0,0,-139.0],[218.0,0,-151.0],[222.0,0,-139.0],[222.0,0,-151.0],[226.0,0,-139.0],[226.0,0,-151.0],[230.0,0,-139.0],[230.0,0,-151.0],[234.0,0,-139.0],[234.0,0,-151.0],[238.0,0,-139.0],[238.0,0,-151.0],[242.0,0,-139.0],[242.0,0,-151.0],[246.0,0,-139.0],[246.0,0,-151.0],[250.0,0,-139.0],[250.0,0,-151.0],[254.0,0,-139.0],[254.0,0,-151.0],[258.0,0,-139.0],[258.0,0,-151.0],[260.0,0,-139.0],[260.0,0,-151.0]],"closed":false,"width":12},{"name":"Fuji alpine snow pass \u2022 Drive surface","verts":[[-29.9,0,-83.0],[-30.1,0,-73.0],[-35.4,0,-83.3],[-36.0,0,-73.3],[-43.9,0,-83.6],[-44.0,0,-73.6],[-53.7,0,-83.2],[-52.7,0,-73.2],[-61.4,0,-81.9],[-59.0,0,-72.1],[-68.2,0,-79.9],[-65.3,0,-70.4],[-75.2,0,-77.8],[-72.6,0,-68.2],[-83.2,0,-75.9],[-81.2,0,-66.1],[-91.2,0,-74.6],[-89.7,0,-64.7],[-97.8,0,-73.6],[-96.4,0,-63.7],[-105.0,0,-72.6],[-103.7,0,-62.7],[-112.7,0,-71.6],[-111.5,0,-61.7],[-120.5,0,-70.8],[-119.6,0,-60.8],[-128.4,0,-70.2],[-127.8,0,-60.2],[-136.1,0,-69.9],[-135.9,0,-59.9],[-143.3,0,-69.9],[-143.7,0,-59.9],[-150.8,0,-70.4],[-151.7,0,-60.5],[-158.7,0,-71.4],[-160.1,0,-61.5],[-166.7,0,-72.6],[-168.5,0,-62.8],[-174.6,0,-74.2],[-176.7,0,-64.4],[-182.0,0,-75.9],[-184.5,0,-66.2],[-188.6,0,-77.8],[-191.6,0,-68.3],[-194.1,0,-79.8],[-197.8,0,-70.5],[-200.6,0,-83.1],[-206.1,0,-74.8],[-205.4,0,-87.6],[-213.4,0,-81.6],[-208.0,0,-92.5],[-217.4,0,-89.2],[-209.2,0,-97.9],[-219.2,0,-96.9],[-208.8,0,-104.2],[-218.6,0,-106.2],[-206.5,0,-111.0],[-215.4,0,-115.5],[-202.5,0,-116.4],[-209.5,0,-123.6],[-198.1,0,-119.8],[-203.4,0,-128.3],[-192.2,0,-122.8],[-196.1,0,-132.1],[-185.1,0,-125.3],[-187.7,0,-134.9],[-177.1,0,-126.8],[-178.5,0,-136.7],[-170.8,0,-127.1],[-170.4,0,-137.1],[-163.7,0,-126.5],[-162.4,0,-136.4],[-155.8,0,-125.3],[-154.2,0,-135.2],[-147.5,0,-124.0],[-146.0,0,-133.9],[-139.1,0,-123.0],[-138.4,0,-133.0],[-131.1,0,-122.9],[-131.7,0,-132.9],[-122.4,0,-124.0],[-124.1,0,-133.9],[-113.6,0,-126.0],[-116.3,0,-135.7],[-105.4,0,-128.8],[-109.1,0,-138.1],[-98.1,0,-132.1],[-102.8,0,-140.9],[-91.9,0,-136.1],[-98.1,0,-143.9],[-85.0,0,-143.5],[-93.3,0,-149.1],[-80.9,0,-152.3],[-90.6,0,-155.0],[-79.9,0,-161.7],[-89.9,0,-161.2],[-81.7,0,-170.0],[-91.1,0,-166.4],[-85.7,0,-177.9],[-94.2,0,-172.7],[-90.8,0,-185.2],[-98.6,0,-179.0],[-96.5,0,-191.6],[-103.5,0,-184.4],[-104.0,0,-197.2],[-108.9,0,-188.5],[-112.6,0,-201.3],[-116.4,0,-192.0],[-120.2,0,-204.1],[-123.7,0,-194.7],[-124.0,0,-205.6],[-128.0,0,-196.4]],"closed":false,"width":10},{"name":"Green forest ridge scenic ascent \u2022 Drive surface","verts":[[30.0,0,150.5],[30.0,0,139.5],[31.7,0,150.5],[31.7,0,139.5],[33.9,0,150.5],[33.9,0,139.5],[36.3,0,150.5],[36.3,0,139.5],[39.1,0,150.5],[39.1,0,139.5],[42.1,0,150.5],[42.1,0,139.5],[45.4,0,150.5],[45.4,0,139.5],[48.8,0,150.5],[48.8,0,139.5],[52.3,0,150.5],[52.3,0,139.5],[55.9,0,150.5],[55.9,0,139.5],[59.6,0,150.5],[59.6,0,139.5],[63.2,0,150.5],[63.2,0,139.5],[66.3,0,150.5],[66.4,0,139.5],[69.0,0,150.6],[69.3,0,139.6],[71.8,0,150.7],[72.2,0,139.7],[74.8,0,150.8],[75.3,0,139.8],[77.8,0,150.9],[78.4,0,140.0],[81.0,0,151.1],[81.6,0,140.1],[84.2,0,151.3],[84.7,0,140.3],[87.5,0,151.4],[87.9,0,140.4],[90.8,0,151.5],[91.1,0,140.5],[94.0,0,151.6],[94.2,0,140.6],[97.3,0,151.6],[97.3,0,140.6],[100.6,0,151.6],[100.3,0,140.6],[103.8,0,151.4],[103.2,0,140.5],[106.9,0,151.2],[105.9,0,140.3],[110.0,0,150.9],[108.6,0,140.0],[113.0,0,150.4],[111.0,0,139.6],[116.3,0,149.8],[114.3,0,139.0],[119.8,0,149.1],[117.6,0,138.3],[123.2,0,148.4],[120.9,0,137.7],[126.7,0,147.6],[124.0,0,136.9],[130.2,0,146.7],[127.1,0,136.1],[133.6,0,145.6],[130.0,0,135.2],[136.9,0,144.4],[132.7,0,134.2],[140.1,0,142.9],[135.2,0,133.1],[143.1,0,141.3],[137.3,0,131.9],[145.9,0,139.3],[139.2,0,130.6],[148.5,0,137.0],[140.6,0,129.3],[150.8,0,134.3],[141.8,0,128.0],[152.5,0,131.3],[142.6,0,126.6],[153.7,0,128.2],[143.1,0,125.3],[154.3,0,125.1],[143.4,0,123.6],[154.6,0,121.9],[143.6,0,121.6],[154.5,0,118.8],[143.5,0,119.3],[154.3,0,115.6],[143.3,0,116.8],[153.9,0,112.4],[143.0,0,114.0],[153.4,0,109.2],[142.5,0,111.0],[152.8,0,106.0],[142.0,0,107.9],[152.2,0,102.7],[141.4,0,104.6],[151.7,0,99.4],[140.8,0,101.1],[151.2,0,96.1],[140.3,0,97.5],[150.8,0,92.8],[139.8,0,93.8],[150.6,0,89.5],[139.6,0,90.0],[150.5,0,86.6],[139.5,0,86.7],[150.4,0,83.7],[139.4,0,83.9],[150.4,0,80.7],[139.4,0,80.8],[150.4,0,77.5],[139.4,0,77.5],[150.4,0,74.1],[139.4,0,74.1],[150.4,0,70.6],[139.4,0,70.7],[150.4,0,67.1],[139.4,0,67.1],[150.4,0,63.5],[139.4,0,63.5],[150.4,0,60.0],[139.4,0,59.9],[150.4,0,56.4],[139.4,0,56.4],[150.4,0,52.9],[139.4,0,52.8],[150.4,0,49.5],[139.4,0,49.4],[150.4,0,46.2],[139.4,0,46.1],[150.4,0,43.1],[139.4,0,43.0],[150.5,0,40.1],[139.5,0,40.0],[150.5,0,37.4],[139.5,0,37.3],[150.5,0,34.9],[139.5,0,34.8],[150.5,0,32.7],[139.5,0,32.7],[150.5,0,30.8],[139.5,0,30.8],[150.5,0,30.0],[139.5,0,30.0]],"closed":false,"width":11},{"name":"Three-lake grand forest circuit \u2022 Drive surface","verts":[[108.8,0,149.5],[115.2,0,140.5],[112.1,0,151.7],[118.1,0,142.5],[116.3,0,154.5],[122.3,0,145.2],[121.3,0,157.7],[127.3,0,148.5],[126.7,0,161.3],[132.9,0,152.1],[132.4,0,165.2],[138.7,0,156.2],[138.0,0,169.3],[144.7,0,160.6],[143.3,0,173.5],[150.4,0,165.1],[148.0,0,177.8],[155.7,0,169.9],[151.8,0,181.9],[160.2,0,174.8],[155.4,0,186.6],[164.4,0,180.3],[159.0,0,192.0],[168.3,0,186.0],[162.6,0,197.7],[172.0,0,191.9],[166.1,0,203.5],[175.5,0,197.8],[169.6,0,209.2],[178.9,0,203.3],[173.1,0,214.5],[182.2,0,208.2],[176.7,0,219.3],[185.2,0,212.3],[180.5,0,223.4],[187.9,0,215.2],[187.4,0,228.2],[192.5,0,218.5],[195.3,0,231.0],[197.1,0,220.1],[203.0,0,231.0],[201.5,0,220.1],[209.8,0,229.3],[206.3,0,218.9],[215.7,0,227.0],[211.0,0,217.0],[221.2,0,223.9],[215.3,0,214.6],[226.7,0,220.0],[219.7,0,211.5],[232.0,0,215.0],[223.8,0,207.6],[236.6,0,209.0],[227.3,0,203.1],[240.1,0,202.0],[229.9,0,198.0],[241.9,0,196.4],[231.2,0,193.6],[243.2,0,190.0],[232.4,0,188.1],[244.2,0,183.2],[233.3,0,181.9],[244.9,0,176.1],[233.9,0,175.4],[245.1,0,169.0],[234.1,0,168.9],[245.0,0,162.3],[234.0,0,162.8],[244.4,0,156.0],[233.5,0,157.5],[243.3,0,150.4],[232.7,0,153.6],[239.9,0,142.8],[230.6,0,148.7],[234.9,0,136.9],[227.5,0,145.1],[229.0,0,132.7],[223.5,0,142.2],[222.6,0,129.6],[218.4,0,139.8],[216.3,0,127.3],[213.3,0,137.9],[209.9,0,126.2],[208.8,0,137.1],[203.4,0,125.9],[203.4,0,136.9],[196.9,0,126.0],[197.3,0,137.0],[190.4,0,126.3],[191.0,0,137.3],[184.4,0,126.6],[184.5,0,137.5],[178.7,0,126.4],[178.1,0,137.4],[171.9,0,126.1],[171.3,0,137.1],[165.0,0,125.7],[164.3,0,136.6],[158.4,0,125.2],[157.6,0,136.2],[152.6,0,124.9],[151.8,0,135.8],[148.2,0,124.6],[147.5,0,135.5],[147.3,0,124.5],[146.7,0,135.5]],"closed":false,"width":11},{"name":"Mega Sky Drive \u2022 4-lane 16m \u2022 Drive surface","verts":[[238.0,0,-186.1],[222.0,0,-185.9],[225.7,0,-219.6],[213.5,0,-209.3],[194.6,0,-237.3],[191.9,0,-221.5],[160.0,0,-238.0],[160.0,0,-222.0],[126.0,0,-238.0],[126.0,0,-222.0],[92.0,0,-238.0],[92.0,0,-222.0],[58.0,0,-238.0],[58.0,0,-222.0],[24.0,0,-238.0],[24.0,0,-222.0],[-10.0,0,-238.0],[-10.0,0,-222.0],[-44.0,0,-238.0],[-44.0,0,-222.0],[-78.0,0,-238.0],[-78.0,0,-222.0],[-112.0,0,-238.0],[-112.0,0,-222.0],[-146.0,0,-238.0],[-146.0,0,-222.0],[-180.0,0,-238.0],[-180.0,0,-222.0],[-214.4,0,-229.5],[-205.7,0,-216.1],[-235.8,0,-200.8],[-220.5,0,-196.3],[-238.0,0,-166.0],[-222.0,0,-166.0],[-238.0,0,-132.0],[-222.0,0,-132.0],[-238.0,0,-98.0],[-222.0,0,-98.0],[-238.0,0,-64.0],[-222.0,0,-64.0],[-238.0,0,-30.0],[-222.0,0,-30.0],[-238.0,0,4.0],[-222.0,0,4.0],[-238.0,0,38.0],[-222.0,0,38.0],[-238.0,0,72.0],[-222.0,0,72.0],[-238.0,0,106.0],[-222.0,0,106.0],[-238.0,0,140.0],[-222.0,0,140.0],[-238.0,0,174.0],[-222.0,0,174.0],[-232.7,0,208.8],[-218.3,0,201.8],[-206.9,0,233.6],[-200.5,0,219.0],[-172.0,0,238.0],[-172.0,0,222.0],[-138.0,0,238.0],[-138.0,0,222.0],[-104.0,0,238.0],[-104.0,0,222.0],[-70.0,0,238.0],[-70.0,0,222.0],[-36.0,0,238.0],[-36.0,0,222.0],[-2.0,0,238.0],[-2.0,0,222.0],[32.0,0,238.0],[32.0,0,222.0],[66.0,0,238.0],[66.0,0,222.0],[100.0,0,238.0],[100.0,0,222.0],[134.0,0,238.0],[134.0,0,222.0],[168.0,0,238.0],[168.0,0,222.0],[202.9,0,235.2],[197.7,0,220.0],[230.7,0,212.6],[216.9,0,204.4],[238.0,0,178.0],[222.0,0,178.0],[238.0,0,144.0],[222.0,0,144.0],[238.0,0,110.0],[222.0,0,110.0],[238.0,0,76.0],[222.0,0,76.0],[238.0,0,42.0],[222.0,0,42.0],[238.0,0,8.0],[222.0,0,8.0],[238.0,0,-26.0],[222.0,0,-26.0],[238.0,0,-60.0],[222.0,0,-60.0],[238.0,0,-94.0],[222.0,0,-94.0],[238.0,0,-128.0],[222.0,0,-128.0],[238.0,0,-162.0],[222.0,0,-162.0],[238.0,0,-184.0],[222.0,0,-184.0]],"closed":true,"width":16},{"name":"North merge \u2022 long entry/exit ramp \u2022 Drive surface","verts":[[3.3,0,258.6],[-5.3,0,261.4],[0.3,0,251.1],[-8.0,0,254.6],[-3.6,0,241.0],[-12.1,0,243.9],[-6.9,0,228.9],[-15.7,0,230.5],[-8.0,0,219.1],[-17.0,0,219.7],[-8.3,0,211.0],[-17.3,0,211.1],[-8.2,0,202.2],[-17.2,0,201.9],[-7.9,0,191.6],[-16.9,0,191.4],[-7.6,0,178.5],[-16.6,0,178.4],[-7.5,0,163.7],[-16.5,0,163.7],[-7.5,0,155.3],[-16.5,0,155.3],[-7.5,0,146.0],[-16.5,0,146.0],[-7.5,0,136.0],[-16.5,0,136.0],[-7.5,0,125.4],[-16.5,0,125.4],[-7.5,0,114.4],[-16.5,0,114.4],[-7.5,0,103.0],[-16.5,0,103.0],[-7.5,0,91.3],[-16.5,0,91.3],[-7.5,0,79.5],[-16.5,0,79.5],[-7.5,0,67.7],[-16.5,0,67.7],[-7.5,0,56.1],[-16.5,0,56.1],[-7.5,0,44.7],[-16.5,0,44.7],[-7.5,0,33.6],[-16.5,0,33.6],[-7.5,0,22.6],[-16.5,0,22.6],[-7.5,0,11.4],[-16.5,0,11.4],[-7.5,0,-0.1],[-16.5,0,-0.1],[-7.5,0,-11.6],[-16.5,0,-11.6],[-7.5,0,-23.1],[-16.5,0,-23.1],[-7.5,0,-34.5],[-16.5,0,-34.5],[-7.5,0,-45.8],[-16.5,0,-45.8],[-7.5,0,-56.9],[-16.5,0,-56.9],[-7.5,0,-67.7],[-16.5,0,-67.7],[-7.5,0,-78.1],[-16.5,0,-78.1],[-7.5,0,-88.1],[-16.5,0,-88.1],[-7.5,0,-97.5],[-16.5,0,-97.5],[-7.6,0,-109.0],[-16.6,0,-108.9],[-8.0,0,-122.5],[-16.9,0,-122.2],[-8.5,0,-135.3],[-17.5,0,-134.8],[-9.1,0,-147.1],[-18.1,0,-146.7],[-9.6,0,-157.9],[-18.6,0,-157.7],[-9.6,0,-167.6],[-18.6,0,-167.8],[-9.1,0,-175.9],[-18.1,0,-176.9],[-7.9,0,-182.8],[-16.7,0,-185.0],[-3.6,0,-191.9],[-10.0,0,-198.1],[3.5,0,-195.4],[1.3,0,-204.1],[15.8,0,-198.0],[13.5,0,-206.7],[25.4,0,-200.4],[23.7,0,-209.2],[35.6,0,-202.0],[34.5,0,-210.9],[46.9,0,-203.3],[46.0,0,-212.2],[58.7,0,-204.5],[57.7,0,-213.4],[70.1,0,-206.0],[68.8,0,-214.9],[81.4,0,-208.0],[79.7,0,-216.8],[93.0,0,-210.3],[91.2,0,-219.1],[104.4,0,-212.7],[102.4,0,-221.5],[115.1,0,-215.1],[113.1,0,-223.9],[124.6,0,-217.3],[122.5,0,-226.1],[137.5,0,-220.5],[135.2,0,-229.2],[148.7,0,-223.6],[146.3,0,-232.2],[156.2,0,-225.7],[153.8,0,-234.3]],"closed":false,"width":9},{"name":"South merge \u2022 long entry/exit ramp \u2022 Drive surface","verts":[[-3.3,0,-258.6],[5.3,0,-261.4],[-0.3,0,-251.1],[8.0,0,-254.6],[3.6,0,-241.0],[12.1,0,-243.9],[6.9,0,-228.9],[15.7,0,-230.5],[8.0,0,-219.1],[17.0,0,-219.7],[8.3,0,-211.0],[17.3,0,-211.1],[8.2,0,-202.2],[17.2,0,-201.9],[7.9,0,-191.6],[16.9,0,-191.4],[7.6,0,-178.5],[16.6,0,-178.4],[7.5,0,-163.7],[16.5,0,-163.7],[7.5,0,-155.3],[16.5,0,-155.3],[7.5,0,-146.0],[16.5,0,-146.0],[7.5,0,-136.0],[16.5,0,-136.0],[7.5,0,-125.4],[16.5,0,-125.4],[7.5,0,-114.4],[16.5,0,-114.4],[7.5,0,-103.0],[16.5,0,-103.0],[7.5,0,-91.3],[16.5,0,-91.3],[7.5,0,-79.5],[16.5,0,-79.5],[7.5,0,-67.7],[16.5,0,-67.7],[7.5,0,-56.1],[16.5,0,-56.1],[7.5,0,-44.7],[16.5,0,-44.7],[7.5,0,-33.6],[16.5,0,-33.6],[7.5,0,-22.6],[16.5,0,-22.6],[7.5,0,-11.4],[16.5,0,-11.4],[7.5,0,0.1],[16.5,0,0.1],[7.5,0,11.6],[16.5,0,11.6],[7.5,0,23.1],[16.5,0,23.1],[7.5,0,34.5],[16.5,0,34.5],[7.5,0,45.8],[16.5,0,45.8],[7.5,0,56.9],[16.5,0,56.9],[7.5,0,67.7],[16.5,0,67.7],[7.5,0,78.1],[16.5,0,78.1],[7.5,0,88.1],[16.5,0,88.1],[7.5,0,97.5],[16.5,0,97.5],[7.6,0,109.0],[16.6,0,108.9],[8.0,0,122.5],[16.9,0,122.2],[8.5,0,135.3],[17.5,0,134.8],[9.1,0,147.1],[18.1,0,146.7],[9.6,0,157.9],[18.6,0,157.7],[9.6,0,167.6],[18.6,0,167.8],[9.1,0,175.9],[18.1,0,176.9],[7.9,0,182.8],[16.7,0,185.0],[3.6,0,191.9],[10.0,0,198.1],[-3.5,0,195.4],[-1.3,0,204.1],[-15.8,0,198.0],[-13.5,0,206.7],[-25.4,0,200.4],[-23.7,0,209.2],[-35.6,0,202.0],[-34.5,0,210.9],[-46.9,0,203.3],[-46.0,0,212.2],[-58.7,0,204.5],[-57.7,0,213.4],[-70.1,0,206.0],[-68.8,0,214.9],[-81.4,0,208.0],[-79.7,0,216.8],[-93.0,0,210.3],[-91.2,0,219.1],[-104.4,0,212.7],[-102.4,0,221.5],[-115.1,0,215.1],[-113.1,0,223.9],[-124.6,0,217.3],[-122.5,0,226.1],[-137.5,0,220.5],[-135.2,0,229.2],[-148.7,0,223.6],[-146.3,0,232.2],[-156.2,0,225.7],[-153.8,0,234.3]],"closed":false,"width":9}];

// Eldoriya uses actual road meshes, rather than an invisible circular circuit, for traffic.
function v5TrafficPath(road,lane=.5){
  const points=[];
  for(let i=0;i+1<road.verts.length;i+=2){
    const a=road.verts[i],b=road.verts[i+1];
    const v=new T.Vector3(...a).lerp(new T.Vector3(...b),lane);
    if(!points.length||v.distanceToSquared(points[points.length-1])>1e-6)points.push(v);
  }
  const lengths=[0];
  for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+points[i].distanceTo(points[i-1]));
  const len=lengths[lengths.length-1];
  const closed=points.length>4&&points[0].distanceTo(points[points.length-1])<3;
  if(closed){lengths.push(len+points[0].distanceTo(points[points.length-1]));points.push(points[0]);}
  const total=lengths[lengths.length-1];
  function locate(t){
    let d=Math.max(0,Math.min(1,t))*total,lo=0,hi=points.length-1;
    while(lo+1<hi){const mid=(lo+hi)>>1;if(lengths[mid]<=d)lo=mid;else hi=mid;}
    return [lo,Math.max(0,Math.min(1,(d-lengths[lo])/Math.max(1e-6,lengths[hi]-lengths[lo])))];
  }
  return {closed,getLength:()=>total,getPointAt(t){const [i,f]=locate(t);return points[i].clone().lerp(points[i+1],f);},
    getTangentAt(t){const [i]=locate(t);return points[i+1].clone().sub(points[i]).normalize();}};
}
function v5StartTraffic(){
  const patterns=[
    ['Tokyo N-S -166',.25,1,11],['Tokyo N-S -166',.75,-1,11],
    ['Tokyo E-W -124',.25,1,12],['Grand lake crossing',.25,1,13],
    ['Mega Sky Drive',.20,1,19],['Mega Sky Drive',.80,-1,19],
    ['North merge',.30,1,13],['South merge',.70,-1,13],
    ['Three-lake grand',.25,1,9],['Lake perimeter forest',.75,-1,9]
  ];
  const options=isMobile?patterns.filter((_,i)=>[0,3,4,5,6].includes(i)):patterns;
  for(const [i,[name,lane,dir,cruise]] of options.entries()){
    const r=v5Data.roads.find(r=>r.name.startsWith(name));if(!r)continue;
    const path=v5TrafficPath(r,lane),p=path.getLength()*(.20+(i*.19)% .65);
    const b={npc:true,v5:true,slot:i,path,dir,speed:cruise*.8,cruise,p,
      obj:cloneDriver(i%3===1?"supra":"bmw",[0x315480,0xcfcfd3,0x9a3c27,0x86765a,0x294944][i%5]),width:.89,length:2.15};
    placeNPC(b,0);
    if(Math.hypot(b.obj.position.x-x,b.obj.position.z-z)<15&&Math.abs(b.obj.position.y-state.elevation)<2){b.p=(b.p+30)%path.getLength();placeNPC(b,0)}
    traffic.push(b);
  }
}
// True PBR HDR reflections, Fresnel clearcoat, animated world-scale wave normals.
const v5WaterTime={value:0};
function v5WaterMaterial(source){
  const m=new T.MeshPhysicalMaterial({
    name:'Eldoriya • HDR freshwater',color:0x244b49,roughness:.13,metalness:.03,
    clearcoat:1,clearcoatRoughness:.09,ior:1.333,envMapIntensity:1.2,side:source.side
  });
  m.onBeforeCompile=shader=>{
    shader.uniforms.v5Time=v5WaterTime;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 v5WaterWorld;')
      .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvec4 v5wp=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nv5wp=instanceMatrix*v5wp;\n#endif\nv5WaterWorld=(modelMatrix*v5wp).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float v5Time; varying vec3 v5WaterWorld;')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 uv5=v5WaterWorld.xz; float tt=v5Time;
        vec2 w=vec2(sin(dot(uv5,vec2(.84,.37))+tt*.72)+.42*sin(dot(uv5,vec2(3.7,-1.3))-tt*1.9),
          cos(dot(uv5,vec2(-.31,1.08))+tt*.55)+.35*cos(dot(uv5,vec2(1.8,4.1))+tt*1.4));
        normal=normalize(mat3(viewMatrix)*normalize(vec3(w.x*.022,1.0,w.y*.022)));
      `).replace('#include <clearcoat_normal_fragment_maps>','#include <clearcoat_normal_fragment_maps>\nclearcoatNormal=normal;');
  };
  m.customProgramCacheKey=()=> 'eldoriya-water-v1';
  return m;
}
let v5Orbit=null,v5OrbitActive=false;
function v5SetOrbit(on){
  if(!M.v5)return;
  if(on&&!playing)return;
  if(!v5Orbit){
    v5Orbit=new OrbitControls(camera,$("view"));v5Orbit.enableDamping=true;v5Orbit.dampingFactor=.08;
    v5Orbit.minDistance=2;v5Orbit.maxDistance=700;v5Orbit.maxPolarAngle=Math.PI*.48;v5Orbit.enabled=false;
  }
  v5OrbitActive=!!on;v5Orbit.enabled=v5OrbitActive;
  $("orbitV5").textContent=on?"Follow":"Orbit";$("orbitV5").setAttribute("aria-pressed",String(!!on));
  clearInputs();window.DXAudio.hush();
  if(on){endReveal();v5Orbit.target.copy(car.position);v5Orbit.target.y+=.9;camera.fov=50;camera.updateProjectionMatrix();v5Orbit.update();}
  else if(playing){window.DXAudio.start();}
}

// Puddle response uses the same world-space asphalt UV as the source road textures.
function v5WetAsphalt(m){
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 v5RoadWorld;')
      .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvec4 v5rp=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nv5rp=instanceMatrix*v5rp;\n#endif\nv5RoadWorld=(modelMatrix*v5rp).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 v5RoadWorld;
      float v5Hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float v5Noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(v5Hash(i),v5Hash(i+vec2(1.,0.)),f.x),mix(v5Hash(i+vec2(0.,1.)),v5Hash(i+vec2(1.,1.)),f.x),f.y);}
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      vec2 v5p=v5RoadWorld.xz*.23;
      float v5Wet=smoothstep(.63,.79,v5Noise(v5p)*.78+v5Noise(v5p*2.9)*.22);
      roughnessFactor=mix(roughnessFactor,.20,v5Wet);
      diffuseColor.rgb*=mix(1.0,.57,v5Wet);
    `);
  };
  m.customProgramCacheKey=()=> 'eldoriya-pbr-puddles-v1';
}
const v5PlanarWaters=[];let v5SharedWater=null,v5WaterActive=null;
function v5WaveNormal(phase){
  // A periodic sum of oblique spectral waves with a broad wavelength
  // distribution, avoiding the obvious regular 'checkerboard' ripple.
  const n=256,bytes=new Uint8Array(n*n*4),waves=[];
  for(let k=0;k<17;k++){
    const a=novaraRand(k+887,1)*6.283185307,b=2+Math.round(1.8*Math.pow(k+1,.84));
    let u=Math.round(b*Math.cos(a)),v=Math.round(b*Math.sin(a));if(!u&&!v)u=1;
    waves.push([u,v,.039/Math.pow(k+1,.72),novaraRand(k+43,2)*Math.PI*2,Math.hypot(u,v)]);
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n*2*Math.PI,v=j/n*2*Math.PI,p=(j*n+i)*4;let dx=0,dz=0;
    for(const [a,b,amp,ph,norm] of waves){const c=amp*Math.cos(a*u+b*v+ph+phase*(.7+amp*8));dx+=a/norm*c;dz+=b/norm*c;}
    const norm=Math.hypot(dx,dz,1);
    bytes[p]=Math.round((dx/norm*.5+.5)*255);bytes[p+1]=Math.round((dz/norm*.5+.5)*255);bytes[p+2]=Math.round((1/norm*.5+.5)*255);bytes[p+3]=255;
  }
  const texture=new T.DataTexture(bytes,n,n,T.RGBAFormat);texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;return texture;
}
// Water2 is the official Three.js water addon with *both* planar reflection and
// underwater refraction (Water.js alone provides reflection only).
function v5MakePlanarWater(root){
  if(typeof DXWater==='undefined')return;
  const water=[];root.updateMatrixWorld(true);
  root.traverse(o=>{if(o.isMesh&&o.material.name.startsWith('Eldoriya • HDR freshwater'))water.push(o);});
  if(!water.length)return;
  const maps=[v5WaveNormal(0),v5WaveNormal(2.1)],v=new T.Vector3();
  const shader={...DXWater.WaterShader,uniforms:{...DXWater.WaterShader.uniforms,
    v5Sun:{value:new T.Vector3(12,3.4,9).normalize()},v5SunColor:{value:new T.Color(0xffdfb6)}},
    fragmentShader:DXWater.WaterShader.fragmentShader.replace('uniform vec3 color;', 'uniform vec3 color;uniform vec3 v5Sun;uniform vec3 v5SunColor;')
      .replace('gl_FragColor = vec4( color, 1.0 ) * mix( refractColor, reflectColor, reflectance );',`
      vec3 refracted=mix(refractColor.rgb*vec3(.48,.83,.79),vec3(.035,.115,.116),.28+.31*(1.-theta));
      float spec=pow(max(dot(normal,normalize(v5Sun+toEye)),0.),155.);
      gl_FragColor=vec4(mix(refracted,reflectColor.rgb,reflectance)+v5SunColor*spec*1.15,1.);
      `)};
  for(const o of water){
    const center=new T.Box3().setFromObject(o).getCenter(new T.Vector3()),src=o.geometry.attributes.position;
    const pos=new Float32Array(src.count*3),uv=new Float32Array(src.count*2);
    for(let i=0;i<src.count;i++){
      v.fromBufferAttribute(src,i).applyMatrix4(o.matrixWorld);
      pos[i*3]=v.x-center.x;pos[i*3+1]=center.z-v.z;uv[i*2]=v.x/20;uv[i*2+1]=v.z/20;
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    if(o.geometry.index)geo.setIndex(o.geometry.index.clone());geo.computeVertexNormals();
    geo.computeBoundingSphere();
    // All lakes share ONE pair of 2K targets. The selected geometry and
    // transforms change with the active lake; no 4x hidden 2K allocations.
    if(!v5SharedWater){
      const resolution=Math.min(2048,renderer.capabilities.maxTextureSize);
      const w=new DXWater(geo,{textureWidth:resolution,textureHeight:resolution,normalMap0:maps[0],normalMap1:maps[1],flowDirection:new T.Vector2(.8,.35),
        flowSpeed:.014,reflectivity:.027,scale:1.0,clipBias:.002,shader});
      w.name='NovaraCity • shared 2K planar reflection and refraction';w.rotation.x=-Math.PI/2;w.position.copy(center);w.material.side=T.DoubleSide;
      w.visible=false;w.castShadow=false;w.receiveShadow=false;root.add(w);v5SharedWater=w;
    }
    v5PlanarWaters.push({base:o,mesh:v5SharedWater,center,geometry:geo});
  }
}
const v5LampPositions=[],v5Lights=[];
function v5HighwayLights(root){
  const r=v5Data.roads.find(r=>r.name.startsWith('Mega Sky Drive'));if(!r)return;
  const p=v5TrafficPath(r,.5),L=p.getLength(),positions=[];
  for(let d=12;d<L-5;d+=28){
    const a=p.getPointAt(d/L),t=p.getTangentAt(d/L);
    const side=(Math.floor(d/28)%2?1:-1);
    const base=a.clone().add(new T.Vector3(t.z,0,-t.x).normalize().multiplyScalar(7.35*side));
    if(!v5Road(base.x,base.z,base.y,.45))continue;
    positions.push(base);
  }
  const steel=new T.MeshStandardMaterial({color:0x393d41,roughness:.44,metalness:.75});
  const emit=new T.MeshStandardMaterial({color:0xfacb83,roughness:.2,metalness:.05,emissive:0xffc174,emissiveIntensity:4.1});
  const poles=new T.InstancedMesh(new T.CylinderGeometry(.065,.14,6.4,8),steel,positions.length);
  const shades=new T.InstancedMesh(new T.BoxGeometry(.62,.14,.36),steel,positions.length);
  const bulbs=new T.InstancedMesh(new T.BoxGeometry(.48,.052,.25),emit,positions.length);
  const matrix=new T.Matrix4();
  positions.forEach((a,i)=>{
    poles.setMatrixAt(i,matrix.makeTranslation(a.x,a.y+3.2,a.z));shades.setMatrixAt(i,matrix.makeTranslation(a.x,a.y+6.44,a.z));
    bulbs.setMatrixAt(i,matrix.makeTranslation(a.x,a.y+6.34,a.z));v5LampPositions.push(new T.Vector3(a.x,a.y+6.22,a.z));
  });
  poles.castShadow=!isMobile;poles.receiveShadow=true;root.add(poles,shades,bulbs);
  if(!isMobile)for(let i=0;i<5;i++){const light=new T.PointLight(0xffcc88,18,15,2);light.visible=false;v5Lights.push(light);world.add(light);}
}
function v5GraphicsStep(dt){
  novaraCoverStep(camera,save.q);
  novaraPineStep(camera,save.q);
  novaraTrafficSignalStep(dt);
  let nearest=null,dist=Infinity;
  const high=save.q===2&&!isMobile&&!dxBoot.lite;
  // One reflection/refraction capture at a time, so multiple lakes cannot
  // recurse into each other; distant/mobile water retains the HDR shader.
  if(high)for(const w of v5PlanarWaters){const d=camera.position.distanceToSquared(w.center);if(camera.position.y>w.center.y+.1&&d<240*240&&d<dist){nearest=w;dist=d;}}
  for(const w of v5PlanarWaters)w.base.visible=w!==nearest;
  if(v5SharedWater){v5SharedWater.visible=!!nearest;
    if(nearest&&v5WaterActive!==nearest){v5SharedWater.geometry=nearest.geometry;v5SharedWater.position.copy(nearest.center);v5SharedWater.updateMatrixWorld(true);v5WaterActive=nearest;}
  }
  if(v5Lights.length){
    const close=high?v5LampPositions.map(p=>({p,d:p.distanceToSquared(car.position)})).filter(a=>a.d<60**2).sort((a,b)=>a.d-b.d):[];
    v5Lights.forEach((l,i)=>{l.visible=!!close[i];if(l.visible)l.position.copy(close[i].p);});
  }
}
