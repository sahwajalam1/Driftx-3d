// Local distances increase towards the finish. Both cities share the same park.
const stripX=-810,stageZ=-2630,quarter=402.336;
const treeLights=[];
let parkStart=false;
function buildPark(){
  const park=new T.Group();park.name='North Park';world.add(park);
  const bars=[];
  function paving(u,s,w,l,h=0){streetRect(park,stripX+u,stageZ-s,w,l,h)}
  function rail(u,s,w,d){
    const x=stripX+u,z=stageZ-s,dx=w>d?w/2:0,dz=w>d?0:d/2;
    bars.push([[x-dx,0,z-dz],[x+dx,0,z+dz]]);
    walls.insert(boxAt(stripX+u,stageZ-s,0,w*.49,d*.49));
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
    for(const sign of [-1,1]){
      if(sign===1&&((i>=-175&&i<=-148)||(i>=-73&&i<=-45)))continue;
      if(maha&&sign<0&&Math.abs(i+390)<26)continue;
      rail(sign*10,i,.38,d);
    }
  }
  // Open skid pad with two separate access breaks.
  paving(90,-110,160,188);
  rail(170,-162,.4,84);rail(170,-58,.4,84);rail(90,-204,160,.4);rail(90,-16,160,.4);
  rail(0,720,20,.45);
  for(const s of [0,quarter]){
    for(const u of [-9,9])rail(u,s,.38,.5);
  }
  for(let j=0;j<3;j++){
    const bulb=flat(0x333333);treeLights.push(bulb);
    add(park,new T.SphereGeometry(.39,14,10),bulb,stripX,4.8-j*.95,stageZ-7.78);
  }
  fenceRows(park,bars);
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
  g.fillStyle='#152331';g.fillText('DRIFT',128,182);g.fillStyle='#ffdc98';g.font='bold 13px system-ui';g.fillText('Village →',194,184);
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
  fenceRows(world,blocks);
}
