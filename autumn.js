// Assets stay local. The optional models are never fetched at BMW startup.
const modelPaths=Object.freeze({
  jesko:'./models/koenigsegg_jesko.glb',supra:'./models/toyota_supra.glb',tokyo:'./models/tokyo.glb',
  tree:'./models/autumn_tree.glb',fence:'./models/fence.glb'
});
const mapsDX={};let avenue;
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
  const [tree,fence,pass,terrain]=await Promise.all([modelPaths.tree,modelPaths.fence,landscapeURLs[0],landscapeURLs[2]].map(u=>loadModelDX(u)));
  mapsDX.tree=tree.scene;mapsDX.fence=fence.scene;
  readRoadAsset(pass.scene);
  mapsDX.terrain=terrain.scene;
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
  const m=new T.MeshStandardMaterial({map:original||mapsDX.road,roughness:.72,metalness:.1,
    envMapIntensity:.8,side:T.DoubleSide,normalMap:!isMobile&&!original?mapsDX.normal:null});
  m.normalScale.setScalar(.23);
  // Two filtered samples from the existing linear roughness atlas. World-space
  // UVs keep wet patches continuous across joins and on curved city roads.
  m.onBeforeCompile=shader=>{
    shader.uniforms.dxRough={value:mapsDX.rough};
    shader.uniforms.dxRain=wetUniforms.dxWater;
    shader.vertexShader='varying vec2 dxAsphalt;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',
      'dxAsphalt=(modelMatrix*vec4(transformed,1.)).xz;\n#include <project_vertex>');
    shader.fragmentShader='varying vec2 dxAsphalt; uniform sampler2D dxRough; uniform float dxRain;\n'+
      shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float dxLarge=texture2D(dxRough,dxAsphalt*.027).g;
        float dxFine=texture2D(dxRough,dxAsphalt.yx*.153).g;
        float dxPatch=1.-smoothstep(.394,.459,mix(dxLarge,dxFine,.25)-dxRain*.03);
        roughnessFactor=mix(.72,.22,dxPatch);
      `);
    if(typeof drivingShader==="function"&&M.cityStart)drivingShader(shader);
  };
  return m;
}
