// Garage only. Project a cached view onto the original asphalt mesh.
let captureShowroom=()=>{};
function autumnShowroom(){
  const redTrees=mapsDX.tree.clone(true);
  redTrees.traverse(o=>{
    if(!o.isMesh||!/^Leaves$/i.test(o.material.name))return;
    const m=o.material=o.material.clone();
    m.color.setRGB(.68,.12,.075);m.map=mapsDX.leaf;m.alphaTest=.45;m.transparent=false;m.side=T.DoubleSide;
  });
  const rows=[],rails=[];
  for(const side of [-1,1]){
    for(let i=-5;i<=5;i++)rows.push([side*(11.45+.48*sin(i*8)),0,i*5.3,2.73*i,6.3+1.1*cos(i*7)]);
    rails.push([[side*8.55,0,-26],[side*8.55,0,26]]);
  }
  originalRows(avenue,redTrees,rows);fenceRows(avenue,rails);
  const count=isMobile?460:840;
  const leaves=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-pi/2),
    new T.MeshStandardMaterial({map:mapsDX.leaf,alphaTest:.5,side:T.DoubleSide,roughness:.59}),count);
  let seed=42;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const tmp=new T.Object3D();
  for(let i=0;i<count;i++){
    let x=(i%2?1:-1)*(5.7-5.6*rand()**2),z=(rand()-.5)*25;
    if(abs(x)<1.35&&abs(z)<2.55)x+=Math.sign(x)*1.7;
    tmp.position.set(x,.008+.005*rand(),z);tmp.rotation.y=rand()*6.28;
    tmp.scale.setScalar(.095+rand()*.14);tmp.updateMatrix();
    leaves.setMatrixAt(i,tmp.matrix);leaves.setColorAt(i,new T.Color().setRGB(1.24,.34+rand()*.58,.38));
  }
  avenue.add(leaves);
  const road=garagePad.children[0],res=isMobile?512:1024;
  const mirror=new Reflector(road.geometry,{textureWidth:res,textureHeight:res,multisample:0,clipBias:.00002});
  mirror.rotation.x=-pi/2;mirror.position.y=-.006;mirror.updateMatrixWorld();
  const inv=mirror.matrixWorld.clone().invert();
  const matrix=new T.Matrix4(),texture=mirror.getRenderTarget().texture;
  const wet=new T.MeshStandardMaterial({color:0xa2acca,roughness:.41,metalness:.1,envMapIntensity:.62,side:T.DoubleSide});
  wet.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{pond:{value:texture},projectWet:{value:matrix},grain:{value:mapsDX.rough}});
    s.vertexShader='varying vec3 streetPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstreetPos=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader='varying vec3 streetPos;uniform mat4 projectWet;uniform sampler2D pond,grain;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec4 qWet=projectWet*vec4(streetPos.x,-.006,streetPos.z,1.);
      vec2 roadUV=streetPos.xz;
      float gWet=texture2D(grain,roadUV*.135).g;
      vec2 ripple=vec2(texture2D(grain,roadUV*1.1).g,texture2D(grain,roadUV*.92+.34).g)-.44;
      float polish=1.-smoothstep(.43,.51,gWet+.32*ripple.y);
      vec2 wetUV=qWet.xy/qWet.w+ripple*vec2(.025,.05)*(1.02-polish);
      vec3 reflected=texture2D(pond,clamp(wetUV,.001,.999)).rgb;
      outgoingLight=mix(outgoingLight*.27,reflected*vec3(.86,.89,.99), .54+.405*polish);
      #include <opaque_fragment>`);
  };
  for(const obj of garagePad.children){
    obj.material=wet;
    const pos=obj.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)pos.setY(i,-.003);
    obj.geometry.computeVertexNormals();
  }
  let last=-Infinity,lastAngle=Infinity,lastBody,lastColor,lastSky,lastAspect;
  const contact=car.getObjectByName('Contact');
  captureShowroom=()=>{
    const now=performance.now(),sky=sun.color.getHex(),color=paint.color.getHex();
    if(lastBody===bodyPivot&&lastColor===color&&sky===lastSky&&lastAspect===camera.aspect&&
       (lastAngle===angle&&!shaking||now-last<(isMobile?80:32)&&abs(angle-lastAngle)<.009))return;
    camera.updateMatrixWorld();garagePad.visible=leaves.visible=false;
    if(contact)contact.visible=false;
    try{
      mirror.onBeforeRender(renderer,scene,camera);
      matrix.copy(mirror.material.uniforms.textureMatrix.value).multiply(inv);
      last=now;lastAngle=angle;lastBody=bodyPivot;lastColor=color;lastSky=sky;lastAspect=camera.aspect;
    }finally{
      garagePad.visible=leaves.visible=true;
      if(contact)contact.visible=true;
    }
  };
}

// Reuse the village assets without changing the driveable village or loading a second GLB.
function autumnBorder(blade,outcrop){
  const verge=[],rocks=[];
  for(const side of [-1,1]){
    for(let i=0;i<146;i++){
      const k=i*2.39996;
      verge.push([side*(9.1+.43*Math.cos(k)), -.075,i*.35-25,k,.64+.33*Math.sin(k)]);
    }
    for(let i=0;i<16;i++)rocks.push([side*(11.5+Math.sin(i)), -.46,i*3.3-25,i*1.94,1.46+.45*Math.cos(i*8)]);
  }
  originalRows(avenue,blade,verge,false,146);
  originalRows(avenue,outcrop,rocks,false,16);
}
