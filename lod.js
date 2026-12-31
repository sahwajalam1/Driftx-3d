// Keep original GLB unchanged. Decimate interior and hard-surface wheel detail before racing.
const lods=[];
function prepareLods(root){
  if(!MeshoptSimplifier.supported)return;
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=mesh.geometry,idx=g.index;
    if(!idx||idx.count<3000)return;
    const pos=g.attributes.position,norm=g.attributes.normal;
    if(!norm||pos.isInterleavedBufferAttribute||norm.isInterleavedBufferAttribute)return;
    const name=mesh.material.name;
    const ratio=/paint/i.test(name)?.79:/interior|engine/i.test(name)?.21:/^Material|^main$|^disk/i.test(name)?.16:.47;
    try{
      const [inds]=MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(idx.array),pos.array,3,norm.array,3,[.085,.085,.085],null,3*Math.floor(idx.count*ratio/3),.013,['Permissive']);
      if(inds.length>idx.count*.91||!inds.length)return;
      const [remap,n]=MeshoptSimplifier.compactMesh(inds);
      const simple=new T.BufferGeometry();
      for(const [key,attr] of Object.entries(g.attributes)){
        const size=attr.itemSize,arr=new attr.array.constructor(n*size);
        for(let i=0;i<attr.count;i++)if(remap[i]<n)for(let k=0;k<size;k++)arr[remap[i]*size+k]=attr.array[i*size+k];
        simple.setAttribute(key,new T.BufferAttribute(arr,size,attr.normalized));
      }
      simple.setIndex(new T.BufferAttribute(n<65536?Uint16Array.from(inds):inds,1));
      lods.push({mesh,original:g,simple});
    }catch(e){console.warn('Full detail retained for',name,e.message)}
  });
}
function chooseLod(){
  for(const {mesh,original,simple} of lods)mesh.geometry=save.q<2&&(playing||window.DXMobile.touch)?simple:original;
}
