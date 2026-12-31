// Internal quality values retain the old saved-game numbering.
let pressure=0,healthy=0,slowWindows=0;
function tunePhone(fps){
  if(!(isMobile?save.adapt:save.desktopAdapt))return;
  healthy=fps>=57?healthy+1:0;
  slowWindows=fps<49?slowWindows+1:0;
  const before=pressure;
  if(slowWindows>=2){pressure=Math.min(2,pressure+1);slowWindows=0}
  if(healthy>=9){pressure=Math.max(0,pressure-1);healthy=0}
  if(before!==pressure)resize();
}
// Strip individual cards rather than deleting branches. Each card has four
// unique vertices. Keep the full geometry for Ultra HD and desktop.
const mobileCards=new WeakMap(),cardBatches=[];
function bindCards(obj){
  if(!isMobile)return;
  const g=obj.geometry;
  if(!g.index||g.index.count!==28584||g.attributes.position.count!==19056)return;
  if(!mobileCards.has(g)){
    const variants=[3,6].map(step=>{
      const lite=g.clone(),pos=lite.attributes.position,index=g.index.array,ids=[];
      const p=new T.Vector3(),center=new T.Vector3();
      for(let k=0;k<index.length;k+=6*step){
        const unique=new Set(index.subarray(k,k+6));center.setScalar(0);
        for(const j of unique)center.add(p.fromBufferAttribute(pos,j));
        center.multiplyScalar(1/unique.size);
        for(const j of unique){
          p.fromBufferAttribute(pos,j).sub(center).multiplyScalar(step===6?1.8:1.45).add(center);
          pos.setXYZ(j,p.x,p.y,p.z);
        }
        for(let j=k;j<k+6;j++)ids.push(index[j]);
      }
      lite.setIndex(ids);lite.computeBoundingSphere();return lite;
    });
    mobileCards.set(g,[variants[0],variants[1],g]);
  }
  cardBatches.push([obj,mobileCards.get(g)]);
}
function phoneDetail(){
  if(!isMobile)return;
  const tier=pressure===2?1:pressure&&save.q===2?0:save.q;
  for(const [o,levels] of cardBatches)o.geometry=levels[tier];
}
