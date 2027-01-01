// The supplied Cherry scan contains a two-span straight road section in Object_10.
// Sample its indexed triangles, UVs and camber; never substitute a generated plane.
let laneAsset,roadFinish;
function readRoadAsset(root){
  let src;
  root.traverse(o=>{if(o.isMesh&&o.geometry.attributes.position.count===7273)src=o});
  if(!src?.geometry.index)throw Error('Missing original road section in cherry_mountain.glb');
  const {index,attributes:{position,uv}}=src.geometry;
  const points=[],indices=[],used=new Map();
  for(const f of [2646,2647,2658,2659])for(let k=0;k<3;k++){
    const i=index.getX(3*f+k);
    if(!used.has(i)){
      used.set(i,points.length);
      const u=uv.getX(i),v=uv.getY(i);
      points.push({u,v,t:u*4,l:(v-.625)*8,p:new T.Vector3().fromBufferAttribute(position,i)});
    }
    indices.push(used.get(i));
  }
  if(points.length!==6||points.some(v=>v.t<0||v.t>1||abs(v.l)>1.01))throw Error('Road UV layout changed');
  const a=points.find(p=>p.t===0&&p.l===1),b=points.find(p=>p.t===1&&p.l===1);
  const c=points.find(p=>p.t===0&&p.l===-1);
  const length=a.p.distanceTo(b.p),width=a.p.distanceTo(c.p);
  for(const q of points){
    const start=points.find(p=>p.t===0&&p.l===q.l),end=points.find(p=>p.t===1&&p.l===q.l);
    q.t=start.p.distanceTo(q.p)/start.p.distanceTo(end.p);
    q.rise=(q.p.z-T.MathUtils.lerp(start.p.z,end.p.z,q.t))/width;
  }
  laneAsset={points,indices,aspect:length/width};
  roadFinish=asphaltDX(src.material.map);
  // Darken the baked scan with the supplied asphalt. Keep the original lane markings.
  const wetAsphalt=roadFinish.onBeforeCompile;
  roadFinish.onBeforeCompile=shader=>{
    wetAsphalt(shader);
    shader.uniforms.aggregateDX={value:mapsDX.road};
    shader.fragmentShader='uniform sampler2D aggregateDX;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 stoneDX=texture2D(aggregateDX,vMapUv*vec2(4.,8.)).rgb;
      float lineDX=smoothstep(.48,.84,diffuseColor.g);
      diffuseColor.rgb=mix(.20*diffuseColor.rgb+stoneDX*1.35,diffuseColor.rgb,lineDX*.63);
    `);
  };
  console.info('Road source: cherry_mountain.glb',src.name);
}
// Batch warped GLB copies in short sections for frustum culling. Shared endpoints seal bends.
function street(parent,n,point,half,level=0,material=roadFinish){
  const out=new T.Group();parent.add(out);out.name='Cherry pass · road';
  const {indices,points}=laneAsset;
  for(let first=0;first<n;first+=32){
    const verts=[],uv=[],ids=[];
    for(let j=first;j<min(first+32,n);j++){
      const offset=verts.length/3;
      for(const q of points){
        const [a,h,b]=point((j+q.t)/n,q.l*half);
        verts.push(a,h+level+q.rise*half*2,b);
        uv.push(q.u,q.v);
      }
      for(const i of indices)ids.push(offset+i);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(ids);g.computeVertexNormals();
    const m=add(out,g,material);m.receiveShadow=!isMobile;
  }
  return out;
}
function streetRect(parent,x,z,w,l,h=0){
  const across=w>l;
  return street(parent,Math.max(1,Math.ceil(max(w,l)/12)),(t,d)=>across?
    [x+(t-.5)*w,h,z+d]:[x+d,h,z+(.5-t)*l],min(w,l)/2);
}
function buildOriginalCircuit(){
  const n=Math.ceil(2*pi*M.r0/5);
  street(world,n,(t,d)=>road(-2*pi*t,d),W);
  if(network)for(const [a,b] of M.forks)street(world,150,(t,d)=>{
    const u=-a-t*(b-a);return road(u,d+forkOffset(M,u));
  },W,.018);
}
// The terrain grid and its UVs are the imported Fuji mesh, registered to deck elevations.
function terrainTile(parent,x,z,w,l,base){
  const src=mapsDX.terrain.getObjectByProperty('isMesh',true);
  mapsDX.terrain.updateMatrixWorld(true);
  const g=src.geometry.clone().applyMatrix4(src.matrixWorld);
  g.computeBoundingBox();
  const b=g.boundingBox,d=b.getSize(new T.Vector3()),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=x+w*((p.getX(i)-b.min.x)/d.x-.5),v=z+l*((p.getZ(i)-b.min.z)/d.z-.5);
    const y=base(u,v)+(p.getY(i)-b.min.y)/d.y*.028;
    p.setXYZ(i,u,y,v);
  }
  g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();
  const m=src.material.clone();m.side=T.DoubleSide;
  if(m.isMeshStandardMaterial){m.roughness=.94;m.metalness=0;m.envMapIntensity=.44}
  const tile=add(parent,g,m);tile.castShadow=false;tile.name='Fuji · ground';
}
function buildTerrain(){
  const base=(u,w)=>{
    if(hasDistrict&&!M.tokyo&&u>90&&u<540&&w< -570&&w> -925){
      const y=deckRay(u,w,-7,7.2);
      if(Number.isFinite(y))return min(-.05,y-.47);
    }
    return ridge?DXPlay.altitude(Math.atan2(w,u))-.24:-.06;
  };
  const r=max(M.r0*1.7,760);
  terrainTile(world,0,0,r*2,r*2,base);
  if(hasDistrict)terrainTile(world,0,-1930,3000,2520,(u,w)=>base(u,w)-.035);
}
// Instance complete child meshes in local batches. Reuse source maps and geometry.
function originalRows(parent,model,items,rail=false,chunkSize=0){
  if(!items.length)return;
  model.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(model,true),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  const offset=new T.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z);
  const tmp=new T.Object3D();
  const stride=chunkSize||(isMobile&&!rail?4:12);
  for(let j=0;j<items.length;j+=stride){
    const rows=items.slice(j,j+stride);
    const batch=new T.Group();parent.add(batch);
    model.traverse(o=>{
      if(!o.isMesh)return;
      const mesh=new T.InstancedMesh(o.geometry,o.material,rows.length);
      mesh.castShadow=mesh.receiveShadow=false;
      rows.forEach(([x,y,z,angle,extent,slope=0],i)=>{
        const k=extent/(rail?size.x:size.y);
        tmp.position.set(x,y,z).sub(batch.position);tmp.rotation.set(0,angle,slope,'YXZ');
        if(rail)tmp.scale.set(k,1.08/size.y,1.08/size.y);else tmp.scale.setScalar(k);
        tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix.multiply(offset).multiply(o.matrixWorld));
      });
      batch.add(mesh);
    });
  }
}
function fenceRows(parent,segments){
  const rows=[];
  for(const [[a,y,b],[u,h,w]] of segments){
    const length=Math.hypot(u-a,w-b),n=Math.ceil(length/5);
    for(let i=0;i<n;i++){
      const t=(i+.5)/n;
      rows.push([a+t*(u-a),y+t*(h-y),b+t*(w-b),Math.atan2(b-w,u-a),Math.hypot(length,h-y)/n,Math.atan2(h-y,length)]);
    }
  }
  originalRows(parent,mapsDX.fence,rows,true);
}
function buildVerges(){
  avenue=new T.Group();scene.add(avenue);
  autumnShowroom();
  if(M.v5)return;
  const count=Math.ceil(2*pi*M.r0/(isMobile?24:14)),trees=[];
  for(let i=0;i<count;i++){
    const t=i*2*pi/count,s=i%2?1:-1;
    const p=road(t,s*(W+7)+forkOffset(M,t));
    if(hasDistrict&&p[2]<-120&&abs(p[0]-225)<80)continue;
    trees.push([...p,t,6+(i%4)]);
  }
  if(winter)loadModelDX(landscapeURLs[3]).then(g=>originalRows(world,prepareLandmark(g.scene,3),trees)).catch(console.error);
  else originalRows(world,mapsDX.tree,trees);
}
