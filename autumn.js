// Assets stay local. The optional models are never fetched at BMW startup.
const modelPaths=Object.freeze({
  jesko:'./models/koenigsegg_jesko.glb',supra:'./models/toyota_supra.glb',tokyo:'./models/tokyo.glb',
  tree:'./models/autumn_tree.glb',fence:'./models/fence.glb'
});
const mapsDX={},mirrorDX={texture:{value:null},matrix:{value:new T.Matrix4()},plane:{value:new T.Vector4()},live:{value:0}};
let reflector,avenue;
async function loadAutumn(){
  const tex=new T.TextureLoader();
  const files={
    road:'./textures/asphalt_color.jpg',normal:'./textures/asphalt_normal.jpg',rough:'./textures/asphalt_roughness.jpg',
    weave:'./textures/carbon_color.jpg',thread:'./textures/carbon_normal.jpg',fiber:'./textures/carbon_roughness.jpg',
    leaf:'./textures/autumn_leaf.png'
  };
  await Promise.all(Object.entries(files).map(async([key,url])=>{
    const data=await fetch(url);
    if(!data.ok)throw Error('Missing '+url);
    const blob=URL.createObjectURL(await data.blob());
    try{
      const map=await tex.loadAsync(blob);
      if(window.DXMobile.touch&&save.q<2&&map.image.width>1024){
        const reduced=document.createElement('canvas');
        reduced.width=reduced.height=1024;
        reduced.getContext('2d').drawImage(map.image,0,0,1024,1024);
        map.image=reduced;map.needsUpdate=true;
      }
      map.colorSpace=['road','weave','leaf'].includes(key)?T.SRGBColorSpace:T.NoColorSpace;
      map.wrapS=map.wrapT=T.RepeatWrapping;
      map.anisotropy=Math.min(isMobile?1:6,renderer.capabilities.getMaxAnisotropy());
      if(['weave','thread','fiber'].includes(key)){map.repeat.set(18,18);map.flipY=false}
      mapsDX[key]=map;
    }finally{URL.revokeObjectURL(blob)}
  }));
  const [tree,fence]=await Promise.all([sceneryDX(modelPaths.tree),sceneryDX(modelPaths.fence)]);
  mapsDX.tree=tree||new T.Group();mapsDX.fence=fence||new T.Group();
  mapsDX.drops=beadNormals();
}
function beadNormals(){
  const n=512,buf=new Uint8Array(n*n*4);
  for(let i=0;i<buf.length;i+=4)buf.set([128,128,255,255],i);
  for(let i=0;i<930;i++){
    const a=Math.random()*n,b=Math.random()*n,r=1.2+Math.random()**3*4;
    for(let y=Math.floor(b-r);y<=b+r;y++)for(let x=Math.floor(a-r);x<=a+r;x++){
      const dx=(x-a)/r,dy=(y-b)/r,q=1-dx*dx-dy*dy;
      if(q>0)buf.set([128+dx*119,128+dy*119,Math.round(128+127*Math.sqrt(q)),255],4*((x+n)%n+((y+n)%n)*n));
    }
  }
  const map=new T.DataTexture(buf,n,n);map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(9,9);map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}
function lampTag(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>',
    '#include <dithering_fragment>\n gl_FragColor.a=.42;');
}
function asphaltDX(original){
  const m=new T.MeshStandardMaterial({
    map:mapsDX.road,normalMap:mapsDX.normal,roughnessMap:mapsDX.rough,
    roughness:.45,metalness:.15,envMapIntensity:1.05,side:T.DoubleSide
  });
  m.normalScale.setScalar(.34);
  m.userData.asphalt=true;
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,wetUniforms,{
      dxMirror:mirrorDX.texture,dxProject:mirrorDX.matrix,dxPlane:mirrorDX.plane,dxLive:mirrorDX.live,
      dxMark:{value:original||mapsDX.road},dxLines:{value:original?1:0}
    });
    shader.vertexShader='varying vec3 dxPos;varying vec2 dxOrig;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      dxPos=(modelMatrix*vec4(transformed,1.)).xyz;
      dxOrig=uv;
      vMapUv=dxPos.xz*.185; vNormalMapUv=vMapUv;vRoughnessMapUv=vMapUv;`);
    shader.fragmentShader=`varying vec3 dxPos;varying vec2 dxOrig;
      uniform sampler2D dxMirror,dxMark;
      uniform mat4 dxProject;
      uniform vec4 dxPlane;
      uniform vec3 dxCarPos,dxRear;
      uniform float dxLive,dxLines,dxBrake,dxWater,dxTime;
    `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 line=texture2D(dxMark,dxOrig).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb*1.28,line,dxLines*(.18+.74*smoothstep(.15,.56,max(line.r,line.g))));
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec2 p=dxPos.xz;
      float noiseDX=texture2D(roughnessMap,p*.047).g;
      float pool=smoothstep(.31,.68, .48+(.51-noiseDX)*2.7+.15*sin(p.x*.89+p.y*.62)+.14*sin(p.y*1.5-p.x*.39)+dxWater*.14);
      roughnessFactor=mix(.46, .125,pool);
    `).replace('#include <normal_fragment_maps>',`
      vec3 flatDX=normal;
      #include <normal_fragment_maps>
      normal=normalize(mix(normal,flatDX,pool*.92));
    `).replace('#include <opaque_fragment>',`
      vec3 rel=dxPos-dxCarPos;
      float trail=dot(rel,dxRear);
      float across=abs(dot(rel.xz,vec2(dxRear.z,-dxRear.x)));
      float back=exp(-3.7*abs(across-.77)-.59*abs(trail-2.8)-abs(rel.y));
      outgoingLight*=.56;
      outgoingLight=outgoingLight/(vec3(1.)+outgoingLight*1.35);
      float patchDX=max(1.-smoothstep(2.,3.9,length(p-vec2(81.,-717.))),1.-smoothstep(2.8,4.7,length(p)));
      patchDX*=1.-smoothstep(.0,.6,abs(dxPos.y));
      pool=max(pool,patchDX*(.78+.14*sin(p.y*3.+p.x)));
      if(dxLive>.5){
        vec4 proj=dxProject*vec4(dxPos,1.);
        vec2 uvDX=proj.xy/max(.001,proj.w);
        float h=abs(dot(dxPlane,vec4(dxPos,1.)));
        float fade=(1.-smoothstep(.09,.58,h))*(1.-smoothstep(14.,45.,length(rel)));
        vec2 warp=texture2D(normalMap,p*.23).xy-.5;
        warp+=dxWater*.012*sin(p*16.+dxTime*4.);
        vec3 mirrored=texture2D(dxMirror,clamp(uvDX+warp*vec2(.005,.018),.001,.999)).rgb;
        float fres=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
        outgoingLight=mix(outgoingLight,mirrored,fade*pool*(.68+.29*fres));
      }
      outgoingLight+=vec3(1.03,.009,.003)*back*(.12+pool*.88)*dxBrake;
      #include <opaque_fragment>
    `);
    lampTag(shader);
  };
  return m;
}
// Project the reflector onto opaque asphalt. The local road tangent follows ramps.
function reflectRoad(enabled){
  mirrorDX.live.value=0;mirrorDX.texture.value=null;
  if(isMobile||!enabled)return;
  if(!reflector)reflector=new Reflector(new T.PlaneGeometry(1,1),{textureWidth:1024,textureHeight:1024,multisample:0,clipBias:.00003});
  const p=car.position,y=playing?state.elevation:0;
  const level=(a,b)=>playing?surfaceY(p.x+a,p.z+b,y,1.05):0;
  const n=new T.Vector3(level(-1,0)-level(1,0),2,level(0,-1)-level(0,1)).normalize();
  reflector.position.set(p.x,y-.01,p.z);
  reflector.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n);
  reflector.updateMatrixWorld();camera.updateMatrixWorld();
  const hidden=[];
  // Exclude the double-sided receiver above the mirror, or it eclipses the car.
  scene.traverseVisible(o=>{
    if(o===cabinRig||o.material?.userData?.asphalt||o.material?.transmission||o.userData.contact){
      hidden.push(o);o.visible=false;
    }
  });
  try{reflector.onBeforeRender(renderer,scene,camera)}
  finally{for(const o of hidden)o.visible=true}
  mirrorDX.plane.value.set(n.x,n.y,n.z,-n.dot(reflector.position));
  mirrorDX.matrix.value.copy(reflector.material.uniforms.textureMatrix.value).multiply(new T.Matrix4().copy(reflector.matrixWorld).invert());
  mirrorDX.texture.value=reflector.getRenderTarget().texture;mirrorDX.live.value=1;
}
