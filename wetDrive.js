// Paint only road materials. The city and driving meshes are never mirrored.
const driveWet={wetView:{value:new T.Matrix4()},wetTex:{value:null},wetEye:{value:new T.Vector3()},wetGain:{value:0}};
function drivingShader(shader){
  Object.assign(shader.uniforms,driveWet);
  shader.vertexShader='varying vec3 roadPoint;\n'+shader.vertexShader.replace('dxAsphalt=(modelMatrix*vec4(transformed,1.)).xz;', 'roadPoint=(modelMatrix*vec4(transformed,1.)).xyz;dxAsphalt=roadPoint.xz;');
  shader.fragmentShader='varying vec3 roadPoint;uniform mat4 wetView;uniform sampler2D wetTex;uniform float wetGain;uniform vec3 wetEye;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 roadDelta=roadPoint-wetEye;
    float zoneWet=wetGain*(1.-smoothstep(14.,53.,length(roadDelta)))*(1.-smoothstep(1.4,4.,abs(roadDelta.y)));
    if(zoneWet>.001){
      vec4 rp=wetView*vec4(roadPoint,1.);
      vec2 coord=rp.xy/max(.001,rp.w)*.5+.5;
      float border=smoothstep(.0,.038,min(min(coord.x,coord.y),min(1.-coord.x,1.-coord.y)));
      vec2 warp=(vec2(dxFine,dxLarge)-.44)*vec2(.035,.05)*(1.-dxPatch*.84);
      vec3 sheen=texture2D(wetTex,clamp(coord+warp,.001,.999)).rgb;
      float puddle=.59+.33*dxPatch+.055*dxRain;
      outgoingLight=mix(outgoingLight,sheen*vec3(.92,.95,1.),zoneWet*border*puddle);
    }
    #include <opaque_fragment>`);
}
let wetDriveStep=()=>{};
function buildDriveAutumn(){
  if(!M.cityStart)return;
  const stage=new T.Scene(),mirror=new T.Group(),eye=new T.PerspectiveCamera();
  stage.add(mirror,new T.HemisphereLight(0xe0e6ff,0x777987,1.38));
  stage.environment=scene.environment;stage.background=scene.environment;
  stage.backgroundIntensity=.88;stage.backgroundBlurriness=.14;
  mirror.matrixAutoUpdate=false;
  const size=isMobile?384:896;
  const rt=new T.WebGLRenderTarget(size,size/2,{depthBuffer:true});
  driveWet.wetTex.value=rt.texture;
  const roadGroup=new T.Group();world.add(roadGroup);
  roadGroup.name='Autumn • roadside';
  const maxTrees=isMobile?24:50, maxLeaves=isMobile?260:630;
  const pair=[],dummy=new T.Object3D();let treeCount=0;
  const tree=mapsDX.tree;tree.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(tree,true),center=bounds.getCenter(new T.Vector3());
  const offset=new T.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z);
  tree.traverse(o=>{
    if(!o.isMesh)return;
    const foliage=o.material.name==='Leaves',m=o.material.clone();
    if(foliage){m.map=mapsDX.leaf;m.alphaTest=.45;m.transparent=false;m.side=T.DoubleSide;m.color.setRGB(.78,.16,.075)}
    const mesh=new T.InstancedMesh(o.geometry,m,maxTrees);
    mesh.frustumCulled=false;mesh.count=0;roadGroup.add(mesh);
    if(foliage)bindCards(mesh);
    const twin=new T.InstancedMesh(o.geometry,m,maxTrees);
    twin.instanceMatrix=mesh.instanceMatrix;twin.frustumCulled=false;
    mirror.add(twin);pair.push([mesh,twin,offset.clone().multiply(o.matrixWorld)]);
  });
  const leaves=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-pi/2),
    new T.MeshBasicMaterial({map:mapsDX.leaf,alphaTest:.48,side:T.DoubleSide,color:0xf59c7a,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),maxLeaves);
  leaves.frustumCulled=false;leaves.count=0;roadGroup.add(leaves);
  // Reuse the deck bins. Reject rooftops and other levels at overpasses.
  function asphalt(u,w,h){
    if(abs(u-stripX)<9&&w< -650&&w> -2550&&abs(h)<2)return 0;
    const hits=pavement.get(cellKey(u,w));let answer=NaN,best=5;
    if(hits)for(const t of hits){
      if(!t.asphalt)continue;
      const dx=u-t.x,dz=w-t.z,a=(dx*t.vz-dz*t.vx)*t.inv,b=(dz*t.ux-dx*t.uz)*t.inv;
      if(a<0||b<0||a+b>1)continue;
      const y=t.y+a*t.uy+b*t.vy;
      if(abs(y-h)<best){answer=y;best=abs(y-h)}
    }
    return answer;
  }
  const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
  const hash=(i,j)=>((Math.imul(i,73856093)^Math.imul(j,19349663))>>>0)%997/997;
  let gx=Infinity,gz=Infinity,gy=Infinity,load=-1;
  // Stable world-space samples, rebuilt only on cell crossings.
  function scatter(u,w,h){
    const a=Math.floor(u/10),b=Math.floor(w/10);
    if(a===gx&&b===gz&&abs(h-gy)<2&&load===pressure)return;
    load=pressure;
    gx=a;gz=b;gy=h;treeCount=0;
    const limit=isMobile?24-6*pressure:50;
    let n=0;
    for(let r=0;r<=(isMobile?7:11);r++)for(let i=a-r;i<=a+r;i++)for(let j=b-r;j<=b+r;j++){
      if(max(abs(i-a),abs(j-b))!==r)continue;
      if(treeCount>=limit&&n>=maxLeaves)break;
      const x=i*10+hash(i,j)*3,z=j*10+hash(j,i)*3;
      if(treeCount<limit&&!Number.isFinite(asphalt(x,z,h))){
        for(const [dx,dz] of dirs){
          const y=asphalt(x+dx*8,z+dz*8,h);
          if(!Number.isFinite(y)||Number.isFinite(asphalt(x+dx*1.5,z+dz*1.5,h)))continue;
          if(Number.isFinite(asphalt(x-dx*3,z-dz*3,h)))continue;
          const scale=(7+hash(i+2,j)*3.4)/(bounds.max.y-bounds.min.y);
          dummy.position.set(x,y-(y>3?1.18:.22),z);dummy.rotation.set(0,hash(j,i)*6.28,0);dummy.scale.setScalar(scale);dummy.updateMatrix();
          const k=treeCount++;
          for(const [mesh,,local] of pair){mesh.setMatrixAt(k,base.multiplyMatrices(dummy.matrix,local))}
          break;
        }
      }
      if(r>4||n>=maxLeaves)continue;
      for(let p=0;p<24&&n<maxLeaves;p++){
        const X=i*10+hash(i*31+p,j)*10,Z=j*10+hash(j*53+p,i+5)*10;
        const y=asphalt(X,Z,h);if(!Number.isFinite(y))continue;
        dummy.position.set(X,y+.018,Z);dummy.rotation.set(0,hash(i+p,j)*6.28,0);
        dummy.scale.setScalar(.11+hash(i*3,j+p)*.14);dummy.updateMatrix();
        leaves.setMatrixAt(n++,dummy.matrix);
      }
    }
    leaves.count=n;leaves.instanceMatrix.needsUpdate=true;
    for(const [mesh,twin] of pair){
      mesh.count=treeCount;twin.count=Math.min(treeCount,isMobile?10:26);
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  const base=new T.Matrix4(),vp=new T.Matrix4(),shift=new T.Matrix4(),saved=new T.Vector3(),up=new T.Vector3();
  let proxy,stamp=-Infinity,lastCamera=-1,lastYaw=0;
  wetDriveStep=()=>{
    const pos=car.position;
    roadGroup.visible=!state.frozenZone;
    if(roadGroup.visible)scatter(pos.x,pos.z,pos.y);
    const U=driveWet;
    U.wetEye.value.copy(pos);
    U.wetGain.value=state.frozenZone?0:1;
    if(!U.wetGain.value)return;
    const now=performance.now(),fps=isMobile?((pressure===2?8:pressure===1?12:18)+(save.q===2?4:0)):36;
    if(!proxy||proxy.userData.model!==activeCar.id){
      if(proxy)freeDriver(proxy);
      proxy=cloneDriver(activeCar.id,paint.color);mirror.add(proxy);
      proxy.getObjectByName('Contact')?.removeFromParent();stamp=-Infinity;
    }
    const unchanged=saved.distanceToSquared(pos)<.000001&&lastYaw===state.yaw&&cam===lastCamera&&
      eye.position.distanceToSquared(camera.position)<.000001&&eye.quaternion.angleTo(camera.quaternion)<.0001&&
      eye.aspect===camera.aspect&&eye.fov===camera.fov&&proxy.userData.lit===state.brake&&proxy.children[0].material.color.equals(paint.color);
    if(unchanged)return;
    // A reflected transform of the lightweight traffic LOD, never a second city render.
    if(now-stamp>=1000/fps||cam!==lastCamera||saved.distanceToSquared(pos)>36||abs(state.yaw-lastYaw)>.19){
      stamp=now;lastCamera=cam;lastYaw=state.yaw;saved.copy(pos);
      proxy.userData.lit=state.brake;
      proxy.position.copy(pos);proxy.quaternion.copy(car.quaternion);
      proxy.children[0].material.color.copy(paint.color);
      spinDriver(proxy,0,turn,state.brake,state.boost);
      up.set(0,1,0).applyQuaternion(car.quaternion);
      if(up.y<.92)up.set(0,1,0);
      const a=up.x,b=up.y,c=up.z,d=2*(up.dot(pos)-.018);
      mirror.matrix.set(1-2*a*a,-2*a*b,-2*a*c,a*d, -2*b*a,1-2*b*b,-2*b*c,b*d, -2*c*a,-2*c*b,1-2*c*c,c*d,0,0,0,1);
      mirror.matrixWorldNeedsUpdate=true;
      camera.updateMatrixWorld();eye.copy(camera,false);
      eye.updateMatrixWorld();vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
      for(const [mesh,twin] of pair){
        twin.geometry=mesh.geometry;
        if(isMobile)twin.count=Math.min(treeCount,pressure===2?3:pressure===1?6:10);
      }
      const previous=renderer.getRenderTarget();
      try{renderer.setRenderTarget(rt);renderer.render(stage,eye)}
      finally{renderer.setRenderTarget(previous)}
    }
    // Stabilise the car between captures even at high speeds.
    U.wetView.value.multiplyMatrices(vp,shift.makeTranslation(saved.x-pos.x,saved.y-pos.y,saved.z-pos.z));
  };
}

// Colour only leaf cutouts on the supplied city assets, retaining trunks and fine alpha edges.
const tokyoLeafIds=new Set([1,2,3,4,5,25,26,74,75,159,160,162,164,165,166,168,169,170,171,208]);
function cityCanopy(mat){
  mat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float leafGreen=diffuseColor.g;
      float coverage=smoothstep(.003,.025,leafGreen-max(diffuseColor.r,diffuseColor.b)*.92);
      vec3 maple=vec3(leafGreen*1.98+diffuseColor.r*.65,leafGreen*.32,diffuseColor.b*.43);
      diffuseColor.rgb=mix(diffuseColor.rgb,maple,coverage);
    `);
  };
}
