// One download and decode per URL. Editable cars get private working geometry.
const isMobile=DXMobile.touch||/android|iphone|ipad/i.test(navigator.userAgent);
const bytesDX=new Map(),modelsDX=new Map();
const dracoCDN='https://www.gstatic.com/draco/versioned/decoders/1.5.7/';
// The large Novara GLB is stored as consecutive, lossless binary segments.
async function novaraAssetBytes(url,progress){
  const manifestUrl=url.replace(/\.glb$/,'.parts.json');
  const response=await fetch(manifestUrl);
  if(!response.ok){
    // Local original single-file copies also remain supported.
    const single=await fetch(url);if(!single.ok)throw Error('Missing Novara GLB or parts manifest');
    return single.arrayBuffer();
  }
  const manifest=await response.json();
  if(manifest.format!=='glb-parts-v1'||!Number.isSafeInteger(manifest.bytes)||manifest.bytes<20||manifest.bytes>110000000||
    !Array.isArray(manifest.parts)||!manifest.parts.length||manifest.parts.length>100)throw Error('Invalid Novara parts manifest');
  const joined=new Uint8Array(manifest.bytes),base=url.slice(0,url.lastIndexOf('/')+1),stem=url.slice(url.lastIndexOf('/')+1,-4);
  let offset=0;
  // Bounded batches reduce peak memory on older mobile devices.
  for(let i=0;i<manifest.parts.length;i+=3){
    const group=manifest.parts.slice(i,i+3);
    const blocks=await Promise.all(group.map(async part=>{
      if(!part.file.startsWith(stem+'.part')||!/^([A-Za-z_]+)\.part\d{2}\.glb$/.test(part.file)||!Number.isSafeInteger(part.bytes)||part.bytes<=0)
        throw Error('Invalid Novara asset part');
      const r=await fetch(base+part.file);if(!r.ok)throw Error('Missing '+part.file);
      const data=new Uint8Array(await r.arrayBuffer());if(data.byteLength!==part.bytes)throw Error('Truncated '+part.file);
      return data;
    }));
    for(const b of blocks){if(offset+b.byteLength>manifest.bytes)throw Error('Invalid Novara asset size');joined.set(b,offset);offset+=b.byteLength;}
    progress?.({loaded:offset,total:manifest.bytes,lengthComputable:true});
  }
  const head=new DataView(joined.buffer);
  if(offset!==manifest.bytes||head.getUint32(0,true)!==0x46546c67||head.getUint32(4,true)!==2||head.getUint32(8,true)!==offset)
    throw Error('Invalid reconstructed Novara GLB');
  if(globalThis.crypto?.subtle&&/^[a-f0-9]{64}$/.test(manifest.sha256)){
    const digest=new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',joined));
    if(Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')!==manifest.sha256)throw Error('Novara asset integrity mismatch');
  }
  return joined.buffer;
}
async function decodeDX(url,progress){
  if(!bytesDX.has(url)){
    const job=(async()=>{
      let data;
      if(/\/(?:NovaraCity|novara_mountains|novara_waterfall|hero_mountain|novara_pine_lods|novara_fence_chest)\.glb$/.test(url))data=await novaraAssetBytes(url,progress);
      else{
        const r=await fetch(url);
        if(!r.ok)throw Error(url+' HTTP '+r.status+' '+r.statusText);
        data=await r.arrayBuffer();
      }
      if(progress)progress({loaded:data.byteLength,total:data.byteLength,lengthComputable:true});
      return data;
    })().catch(e=>{bytesDX.delete(url);throw e});
    bytesDX.set(url,job);
  }
  const data=await bytesDX.get(url);
  const parse=async path=>{
    const d=new DRACOLoader().setDecoderPath(path).setWorkerLimit(isMobile?1:2);
    try{return await new GLTFLoader().setMeshoptDecoder(window.MeshoptDecoder).setDRACOLoader(d).parseAsync(data,url.slice(0,url.lastIndexOf('/')+1))}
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
function loadModelDX(url,progress){
  if(!modelsDX.has(url)){
    const file=url.split('/').pop();
    const pending=decodeDX(url,progress).then(g=>{
      if(!g.scene.getObjectByProperty('isMesh',true))throw Error('No mesh in '+url);
      console.info('LOADED: '+file);
      return g;
    }).catch(error=>{
      modelsDX.delete(url);
      console.error('MISSING: '+file,url,error);
      throw error;
    }).finally(()=>bytesDX.delete(url));
    modelsDX.set(url,pending);
  }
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
