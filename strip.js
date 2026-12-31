// Local distances increase towards the finish. Both cities share the same park.
const stripX=-810,stageZ=-2630,quarter=402.336;
const treeLights=[];
let parkStart=false;
function buildPark(){
  const park=new T.Group();park.name='North Park';world.add(park);
  const roadMat=asphaltDX(),steel=mat(0x252f39),paintLine=flat(0xe3dfca);
  const bars=[],lines=[];
  function paving(u,s,w,l,h=0){
    const mesh=add(park,new T.PlaneGeometry(w,l).rotateX(-pi/2),roadMat,stripX+u,h,stageZ-s);
    mesh.receiveShadow=true;
  }
  function rail(u,s,w,d){
    bars.push([stripX+u,.41,stageZ-s,w,.82,d]);
    walls.insert(boxAt(stripX+u,stageZ-s,0,w*.49,d*.49));
  }
  function batch(items,m){
    const o=new T.InstancedMesh(new T.BoxGeometry(),m,items.length),tmp=new T.Object3D();
    items.forEach(([a,b,c,w,h,d],i)=>{
      tmp.position.set(a,b,c);tmp.scale.set(w,h,d);tmp.updateMatrix();o.setMatrixAt(i,tmp.matrix);
    });
    park.add(o);
  }
  const entry=M.tokyo?-285:-2010;
  // Tokyo's north end opens directly onto the highway. Hongcity uses the west bypass.
  paving(0,(entry+720)/2,20,720-entry);
  if(!M.tokyo){
    paving(500,-2010,1000,18,.009);
    for(const s of [-1,1])rail(191,-2010+s*9,360,.38);
  }
  for(let i=entry+10;i<720;i+=20){
    const d=Math.min(20,730-i);
    if(i< -16||i>quarter+6)lines.push([stripX,.013,stageZ-i,.14,.02,6]);
    for(const sign of [-1,1]){
      if(sign===1&&((i>=-175&&i<=-148)||(i>=-73&&i<=-45)))continue;
      if(maha&&sign<0&&Math.abs(i+390)<26)continue;
      rail(sign*10,i,.38,d);
    }
  }
  // Open skid pad with two separate access breaks.
  paving(90,-110,160,188);
  rail(170,-110,.4,188);rail(90,-204,160,.4);rail(90,-16,160,.4);
  rail(0,720,20,.45);
  for(const s of [0,quarter]){
    for(let j=0;j<24;j++)for(let k=0;k<2;k++)if((j+k)%2===0)
      lines.push([stripX-9.2+j*.8,.016,stageZ-s+k*.8,.8,.02,.8]);
    for(const u of [-9,9])rail(u,s,.38,.5);
    for(const u of [-9,9])box(park,steel,stripX+u,3,stageZ-s,.38,6,.48);
    box(park,steel,stripX,6,stageZ-s,18.5,1.36,.48);
    const cv=document.createElement('canvas');cv.width=1024;cv.height=80;
    const g=cv.getContext('2d');g.fillStyle='#151b24';g.fillRect(0,0,1024,80);
    g.textAlign='center';g.font='bold italic 48px Arial';g.fillStyle='#ffdb99';
    g.fillText(s?'FINISH    /    402.336 M':'DRIFT X     /     QUARTER MILE',512,58);
    const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
    add(park,new T.PlaneGeometry(17,1.28),new T.MeshBasicMaterial({map:tex}),stripX,6,stageZ-s+.26);
  }
  lines.push([stripX,.013,stageZ-quarter/2,.17,.02,quarter]);
  for(const u of [-7.8,-.1,.1,7.8])lines.push([stripX+u,.013,stageZ+8,.13,.02,16]);
  box(park,steel,stripX,3.85,stageZ-8,1.04,3,.32);
  for(let j=0;j<3;j++){
    const bulb=flat(0x333333);treeLights.push(bulb);
    add(park,new T.SphereGeometry(.39,14,10),bulb,stripX,4.8-j*.95,stageZ-7.78);
  }
  batch(bars,mat(0x858988));batch(lines,paintLine);
  park.traverse(o=>{if(o.isMesh){o.updateMatrix();o.matrixAutoUpdate=false}});
}
function staging(){
  return playing&&M.cityStart&&!D.mode&&abs(x-stripX)<8&&z>=stageZ-2&&z<=stageZ+17&&abs(v)<2;
}
function stageCar(lane=0){
  clearImpact();clearInputs();x=stripX+(lane?4:-4);z=stageZ+2.41;
  v=yaw=heading=turn=0;state.elevation=0;
  Object.assign(state,{x,z,v,yaw,heading,supportX:x,supportZ:z});
  car.position.set(x,0,z);car.rotation.set(0,0,0);
}
function parkRadar(c){
  const g=c.getContext('2d');g.setTransform(c.width/260,0,0,c.height/260,0,0);g.clearRect(0,0,260,260);
  g.fillStyle='#919da8';g.fillRect(94,8,12,244);g.fillRect(106,138,87,82);
  g.fillStyle='#ffcf80';g.fillRect(94,131,12,3);g.fillRect(94,34,12,3);
  g.font='bold 16px Arial';g.fillText('FINISH',114,38);g.fillText('STAGE',114,132);
  g.fillStyle='#152331';g.fillText('DRIFT',128,182);
  g.fillStyle='#b6ff52';g.beginPath();
  g.arc(100+(x-stripX)*.55,clamp(132+(z-stageZ)*(z>stageZ?.42:.245),6,252),6,0,pi*2);g.fill();
}
// Use the same polyline for the visible barrier and its collision boxes.
// Leave breaks at the field gates, branches, and the city link.
function protectRoads(){
  if(expanded)return; // authored map meshes use their own street geometry
  const blocks=[],n=500;
  function segment(a,b){
    walls.segment(a[0],a[2],b[0],b[2]);blocks.push([a,b]);
  }
  for(let i=0;i<n;i++){
    const a=i*2*pi/n,b=(i+1)*2*pi/n,off=network?forkOffset(M,a):0,next=network?forkOffset(M,b):0;
    for(const s of [-1,1]){
      const side=s*(W+.25);
      if(abs(sin(a*2+.74))<.079)continue;
      const p=road(a,side);
      if(hasDistrict&&p[2]<-125&&abs(p[0]-225)<76)continue;
      if(off*s<=0||abs(off)>2*W+1)segment(p,road(b,side));
      if(off*s>0||abs(off)>2*W+1)segment(road(a,off+side),road(b,next+side));
    }
  }
  const rails=new T.InstancedMesh(new T.BoxGeometry(),mat(0x90999c),blocks.length),o=new T.Object3D();
  blocks.forEach(([[a,h,b],[u,k,w]],i)=>{
    o.position.set((a+u)/2,(h+k)/2+.36,(b+w)/2);
    o.rotation.y=Math.atan2(u-a,w-b);o.scale.set(.19,.72,Math.hypot(u-a,w-b)+.04);o.updateMatrix();rails.setMatrixAt(i,o.matrix);
  });
  world.add(rails);
}
