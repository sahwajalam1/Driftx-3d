// Bake local model transforms once and instance the same geometry along each verge.
function buildVerges(){
  avenue=new T.Group();scene.add(avenue);
  let seed=158;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const plane=()=>new T.PlaneGeometry(1,1).rotateX(-pi/2);
  const standard=opts=>new T.MeshStandardMaterial(opts);
  function mask(draw,n=256){
    const cv=document.createElement('canvas');cv.width=cv.height=n;
    const c=cv.getContext('2d');draw(c);
    const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=isMobile?1:4;return t;
  }
  const grassTex=mask(c=>{
    for(let i=0;i<115;i++){
      const x=rnd()*256;
      c.fillStyle=['#626333','#767344','#9f914e','#43512d','#a15a2a'][i%5];
      c.beginPath();c.moveTo(x,256);c.lineTo(x+8,256);c.lineTo(x+70*rnd()-35,12+180*rnd());c.fill();
    }
  });
  const chain=mask(c=>{
    c.strokeStyle='#909392';c.lineWidth=2.5;
    for(let i=-256;i<=512;i+=32){
      c.beginPath();c.moveTo(i,0);c.lineTo(i+256,256);c.moveTo(i,0);c.lineTo(i-256,256);c.stroke();
    }
  });
  chain.wrapS=chain.wrapT=T.RepeatWrapping;chain.repeat.set(3,1);
  const lid=mask(c=>{
    c.translate(128,128);c.fillStyle='#363634';c.fillRect(-128,-128,256,256);
    for(let i=0;i<3800;i++){c.fillStyle=i%2?'#664b39':'#252527';c.fillRect(rnd()*256-128,rnd()*256-128,2,2)}
    for(const r of [126,116,108,96,39,32]){
      c.beginPath();c.arc(0,0,r,0,2*pi);c.lineWidth=5;c.strokeStyle='#17191a';c.stroke();c.lineWidth=1.5;c.strokeStyle='#85827a';c.stroke()
    }
    c.rotate(.78);
    for(let i=-90;i<96;i+=17)for(let j=-90;j<96;j+=17)if(Math.hypot(i,j)<90&&Math.hypot(i,j)>42){
      c.fillStyle='#141411';c.fillRect(i,j,10,5);c.fillStyle='#898479';c.fillRect(i,j,10,1.5)
    }
  });
  const items=[];
  function item(key,g,m,cast=false){
    items.push({key,g,m,cast});
  }
  for(const key of ['tree','fence']){
    const root=mapsDX[key];root.updateMatrixWorld(true);
    root.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry.clone().applyMatrix4(o.matrixWorld);
      const leaf=o.material.name==='Leaves';
      const m=key==='fence'?standard({color:0x484944,roughness:.45,metalness:.67}):
        standard({vertexColors:true,roughness:.78,side:T.DoubleSide,transparent:false,alphaTest:leaf?.5:0,
          map:leaf?mapsDX.leaf:null});
      if(leaf)m.color.setRGB(.87,1.24,.86);
      item(key,g,m,true);
    });
  }
  item('fence',new T.PlaneGeometry(2.94,.94).translate(0,.75,0),standard({map:chain,color:0x393f43,alphaTest:.46,side:T.DoubleSide,metalness:.6}));
  const curb=new RoundedBoxGeometry(1,.17,.29,1,.025);
  const color=[];
  for(let i=0;i<curb.attributes.position.count;i++){
    const q=curb.attributes.position.getY(i)>.01?.44:.13;color.push(q,q*.98,q*.94)
  }
  curb.setAttribute('color',new T.Float32BufferAttribute(color,3));
  item('curb',curb,standard({vertexColors:true,roughness:.85,normalMap:mapsDX.normal,normalScale:new T.Vector2(.25,.25)}),true);
  item('base',new T.BoxGeometry(1,.1,1.55),standard({roughness:.91,color:0x404329,normalMap:mapsDX.normal}));
  const blades=new T.PlaneGeometry(1,1).translate(0,.5,0);
  item('grass',mergeGeometries([blades,blades.clone().rotateY(pi/2)]),standard({map:grassTex,alphaTest:.5,side:T.DoubleSide,roughness:.7}));
  item('hedge',new T.DodecahedronGeometry(1,0),standard({color:0x293320,roughness:.78,normalMap:mapsDX.normal}));
  const cutout={map:mapsDX.leaf,alphaTest:.5,side:T.DoubleSide,transparent:false,roughness:.64};
  item('leaf',plane(),standard({...cutout,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  item('ivy',new T.PlaneGeometry(1,1),standard({...cutout,color:0x628141}));
  item('lid',new T.CircleGeometry(.36,48).rotateX(-pi/2),standard({map:lid,normalMap:mapsDX.normal,
    roughness:.38,metalness:.71,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
  const temp=new T.Object3D();
  function strip(parent,steps,path){
    const list={};
    function push(key,p,yaw,sx,sy,sz,tilt=0){
      temp.position.copy(p);temp.rotation.set(tilt,yaw,0,'YXZ');temp.scale.set(sx,sy,sz);temp.updateMatrix();
      (list[key]??=[]).push(temp.matrix.clone());
    }
    for(const sign of [-1,1])for(let i=0;i<steps;i++){
      const at=(t,offset,h=0)=>{const v=path(i+t,sign,offset);v.y+=h;return v};
      const v0=at(0,0),v1=at(1,0);if(!Number.isFinite(v0.y+v1.y)||abs(v0.y-v1.y)>.55)continue;
      const d=v1.clone().sub(v0),len=d.length(),yaw=Math.atan2(-d.z,d.x);
      push('curb',at(.5,0,.064),yaw,len-.009,1,1);
      push('base',at(.5,.88,.02),yaw,len,1,1);
      push('fence',at(.5,1.53,.025),yaw,len/2.95,1,1);
      if(i%4===1){
        const scale=.74+rnd()*.41;
        push('tree',at(.4,1.94),rnd()*pi*2,scale,scale,scale);
      }
      if(i%9===3)push('lid',at(.4,-1.36,.015),yaw,1,1,1);
      for(let j=0;j<15;j++)push('grass',at(rnd(),.24+rnd()*1.17,.064),rnd()*pi,.58,.17+rnd()*.32,.53,rnd()*.25);
      for(let j=0;j<4;j++)push('hedge',at(rnd(),2.35,.34),rnd()*pi,.69,.4+rnd()*.61,.77);
      for(let j=0;j<17;j++)push('ivy',at(rnd(),1.68,.19+rnd()*.75),yaw+rnd()-.5,.44,.41,1,rnd());
      for(let j=0;j<48;j++){
        const r=.135+.23*rnd();
        push('leaf',at(rnd(),-.19-rnd()**3*(parent===avenue?6.25:8.9),.013+.011*rnd()),rnd()*6.28,r,1,r,.032*rnd());
      }
    }
    for(const {key,g,m,cast} of items){
      const instances=list[key];if(!instances)continue;
      const mesh=new T.InstancedMesh(g,m,instances.length);mesh.name='Autumn '+key;
      if(key==='tree')bindCards(mesh);
      instances.forEach((matrix,i)=>{
        mesh.setMatrixAt(i,matrix);
        if(key==='leaf'||key==='tree'||key==='curb')mesh.setColorAt(i,new T.Color().setRGB(.73+rnd()*.26,.48+rnd()*.48,.4+rnd()*.55));
      });
      mesh.castShadow=cast;mesh.receiveShadow=true;parent.add(mesh);
    }
  }
  strip(avenue,24,(i,s,l)=>new T.Vector3(s*(7.4+l),0,(i-12)*2.95));
  if(M.cityStart){
    for(let j=0;j<19;j++){
      const start=-278+j*47.2;
      if(start< -25&&start> -228)continue;
      const group=new T.Group();world.add(group);
      group.userData.orchard=new T.Vector3(stripX,0,stageZ-start-22);
      strip(group,16,(i,s,l)=>new T.Vector3(stripX+s*(10.25+l),0,stageZ-start-i*2.95));
    }
  }
  if(hasDistrict&&!M.tokyo){
    for(const start of [-32,15,62,109]){
      strip(world,16,(i,s,l)=>{
        const u=start+i*2.95,w=-717+s*(10.2+l);
        return new T.Vector3(u,surfaceY(u,w,.12,.39),w);
      });
    }
  }
  // Group the open circuit foliage in short runs for frustum culling.
  const runs=Math.max(8,Math.round(M.r0*2*pi/47));
  for(let j=0;j<runs;j+=2){
    const a=(j+.5)*2*pi/runs;
    if(abs(sin(a*2+.74))<.3)continue;
    if(network&&forkOffset(M,a)>0||hasDistrict&&sin(a)<-.55)continue;
    const group=new T.Group();group.name='Orchard';world.add(group);
    strip(group,16,(i,s,l)=>new T.Vector3(...road((j+i/16)*2*pi/runs,s*(W+.25+l))));
    const middle=road(a,0);
    group.userData.orchard=new T.Vector3(...middle);
  }
}
