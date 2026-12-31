// One in-flight request per model. Keep source buffers for cars because wheel
// extraction mutates geometry. Re-parsing on a later switch avoids keeping 3 GPUs' worth of meshes.
const isMobile=DXMobile.touch||/android|iphone|ipad/i.test(navigator.userAgent);
const bytesDX=new Map(),modelsDX=new Map();
const dracoCDN='https://www.gstatic.com/draco/versioned/decoders/1.5.7/';
// Decoration failures must never reject the garage bootstrap.
async function sceneryDX(url,prepare=x=>x){
  let timer;
  try{
    const deadline=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error("Scenery timed out")),12000);
    });
    const {scene}=await Promise.race([loadModelDX(url),deadline]);
    if(!scene?.getObjectByProperty("isMesh",true))throw Error("Empty model");
    return prepare(scene);
  }catch(e){
    console.warn("Optional scenery skipped",url,e.message);
    return null;
  }finally{clearTimeout(timer)}
}
async function decodeDX(url,progress){
  if(!bytesDX.has(url)){
    const job=(async()=>{
      const r=await fetch(url);
      if(!r.ok)throw Error('Missing '+url);
      const data=await r.arrayBuffer();
      if(progress)progress({loaded:data.byteLength,total:data.byteLength,lengthComputable:true});
      return data;
    })().catch(e=>{bytesDX.delete(url);throw e});
    bytesDX.set(url,job);
  }
  const data=await bytesDX.get(url);
  const parse=async path=>{
    const d=new DRACOLoader().setDecoderPath(path).setWorkerLimit(isMobile?1:2);
    try{return await new GLTFLoader().setDRACOLoader(d).parseAsync(data,url.slice(0,url.lastIndexOf('/')+1))}
    finally{d.dispose()}
  };
  // Bundled 1.5.x decoder works offline. CDN is a fallback for incomplete hosted folders.
  let gltf;
  try{gltf=await parse('./draco/')}catch(err){
    if(!navigator.onLine||window.DXEmbedded||window.DXPhoto)throw err;
    gltf=await parse(dracoCDN);
  }
  if(isMobile){
    const converted=new Map();
    gltf.scene.traverse(o=>{
      if(!o.isMesh)return;
      const m=o.material;
      if(m.isMeshPhysicalMaterial){
        if(!converted.has(m)){
          const out=new T.MeshStandardMaterial();
          T.MeshStandardMaterial.prototype.copy.call(out,m);
          converted.set(m,out);
          const info=gltf.parser.associations.get(m);
          if(info)gltf.parser.associations.set(out,info);
        }
        o.material=converted.get(m);
      }
      for(const k of ['map','normalMap','roughnessMap','metalnessMap','emissiveMap','alphaMap'])
        if(o.material[k])o.material[k].anisotropy=1;
    });
  }
  return gltf;
}
function loadModelDX(url){
  if(!modelsDX.has(url))modelsDX.set(url,decodeDX(url).then(g=>{bytesDX.delete(url);return g}));
  return modelsDX.get(url);
}
function finishDXMaterial(params={}){
  if(!isMobile)return new T.MeshPhysicalMaterial(params);
  const out=new T.MeshStandardMaterial();
  for(const [key,val] of Object.entries(params))if(key in out)out.setValues({[key]:val});
  return out;
}
function underCar(root){
  const source=car.getObjectByName('Contact');
  if(source&&!root.getObjectByName('Contact'))root.add(source.clone());
  return root;
}
