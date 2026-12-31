// A unified driver rig avoids empty dashboards in exterior-only models.
let cabinRig,steeringMesh,dashTexture,lastDash='',transition=null;
function initCabin(){
  scene.add(camera);
  cabinRig=new T.Group();camera.add(cabinRig);cabinRig.visible=false;
  const leather=new T.MeshStandardMaterial({color:0x252831,roughness:.86});
  const textile=new T.MeshStandardMaterial({color:0x43434a,roughness:.96});
  const carbon=finishDXMaterial({map:mapsDX.weave,normalMap:mapsDX.thread,normalScale:new T.Vector2(.12,.12),roughness:.39,clearcoat:.68});
  const alloy=mat(0x838b98),led=flat(0x4dbced);
  const dash=box(cabinRig,leather,0,-.427,-.75,2.95,.36,.42);dash.rotation.x=.09;
  box(cabinRig,carbon,0,-.312,-.525,2.8,.09,.045);
  box(cabinRig,led,0,-.264,-.503,2.6,.003,.004);
  for(const s of [-1,1]){
    const post=box(cabinRig,textile,s*1.13,.03,-.91,.085,1.5,.09);
    post.rotation.z=s*.43;
    box(cabinRig,leather,s*.343,-.251,-.59,.086,.063,.12);
    for(let i=0;i<5;i++)box(cabinRig,alloy,s*.343,-.269+i*.009,-.528,.072,.0016,.004);
  }
  const glass=finishDXMaterial({color:0x92aabb,transparent:true,opacity:.045,roughness:.14,metalness:.18,depthWrite:false});
  const pane=add(cabinRig,new T.PlaneGeometry(3.5,1.65),glass,0,.15,-1.17);pane.rotation.x=.32;
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=220;
  dashTexture=new T.CanvasTexture(canvas);dashTexture.colorSpace=T.SRGBColorSpace;dashTexture.generateMipmaps=false;dashTexture.minFilter=T.LinearFilter;
  const hood=box(cabinRig,leather,0,-.16,-.637,.405,.129,.07);
  hood.rotation.x=-.14;
  add(cabinRig,new T.PlaneGeometry(.382,.107),new T.MeshBasicMaterial({map:dashTexture,toneMapped:false}),0,-.16,-.592);
  const wheel=new T.Group();wheel.position.set(0,-.319,-.45);wheel.rotation.x=-.18;
  cabinRig.add(wheel);steeringMesh=new T.Group();wheel.add(steeringMesh);
  add(steeringMesh,new T.TorusGeometry(.15,.016,12,64),leather,0,0,0);
  add(steeringMesh,new T.TorusGeometry(.149,.0016,5,64),alloy,0,0,.016);
  box(steeringMesh,led,0,.15,.017,.012,.031,.004);
  for(const s of [-1,1]){
    box(steeringMesh,alloy,.09*s,.006,0,.112,.038,.011);
    box(steeringMesh,carbon,.089*s,.007,.009,.11,.032,.009);
    for(let j=0;j<3;j++)box(steeringMesh,alloy,(.08+j*.013)*s,.014,.016,.007,.006,.002);
  }
  box(steeringMesh,carbon,0,-.092,0,.046,.109,.014);
  add(steeringMesh,new T.CylinderGeometry(.062,.052,.047,32).rotateX(pi/2),leather,0,0,.015);
  add(steeringMesh,new T.TorusGeometry(.024,.0019,6,36),alloy,0,0,.04);
}
function updateCabin(driver){
  cabinRig.visible=driver;
  bodyPivot.visible=!driver;
  for(const a of axles)a.steer.visible=!driver;
  document.body.classList.toggle('inCabin',driver);
  if(!driver)return;
  steeringMesh.rotation.z=turn*2.2;
  const rpm=Math.round(state.engine.rpm/100),speed=Math.round(abs(v)*3.6),gear=v<-.2?'R':state.engine.gear;
  const stamp=[rpm,speed,gear,activeCar.id].join('/');
  if(stamp===lastDash)return;
  lastDash=stamp;
  const g=dashTexture.image.getContext('2d');
  g.fillStyle='#07121b';g.fillRect(0,0,768,220);
  g.textAlign='center';g.fillStyle='#fcfcff';g.font='bold 88px Arial';g.fillText(speed,384,145);
  g.font='bold 28px Arial';g.fillStyle='#83dfff';g.fillText('KM/H',384,185);
  g.font='bold 42px Arial';g.fillText(activeCar.label.toUpperCase(),154,123);
  g.fillStyle='#ffcb84';g.fillText('GEAR  '+gear,618,123);
  g.font='28px Arial';g.fillStyle='#c5d6e4';g.fillText(rpm*100+' RPM',614,173);
  for(let i=0;i<38;i++){g.fillStyle=i>rpm*3800/dxMotor.limit?'#26343e':i>30?'#fc4e32':'#54caff';g.fillRect(44+i*18,22,15,16)}
  dashTexture.needsUpdate=true;
}
function blendView(dt){
  if(!transition)return;
  transition.t+=dt;
  const u=min(1,transition.t/.32),k=1-u*u*(3-2*u);
  camera.position.lerp(transition.p,k);camera.quaternion.slerp(transition.q,k);
  camera.fov+=(transition.fov-camera.fov)*k;
  if(u===1)transition=null;
}
