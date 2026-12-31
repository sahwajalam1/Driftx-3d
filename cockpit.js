let transition=null,windowDown=false,windowOpen=0;
function initCabin(){
  scene.add(camera);

}
function updateCabin(pov,dt=0){
  document.body.classList.toggle('inCabin',pov);
  animateWindows(dt);
}
function eyeView(){
  const seat=DRIVER_OFFSETS[activeCar.id];
  bodyPivot.updateWorldMatrix(true,false);
  camera.position.set(seat.x,seat.eye-.38,seat.z+(seat.depth||.36)).applyMatrix4(bodyPivot.matrixWorld);
  bodyPivot.getWorldQuaternion(camera.quaternion);
  camera.rotateX(-.158+.002*sin(time*37)*min(1,abs(v)/21));
  camera.near=.035;
}
function blendView(dt){
  if(!transition)return;
  transition.t+=dt;
  const u=min(1,transition.t/.32),k=1-u*u*(3-2*u);
  camera.position.lerp(transition.p,k);camera.quaternion.slerp(transition.q,k);
  camera.fov+=(transition.fov-camera.fov)*k;
  if(u===1)transition=null;
}

// Cockpit eye points in the original vehicle frame.
const DRIVER_OFFSETS={
  bmw:{x:-.355,z:-.14,eye:1.186},
  supra:{x:-.35,z:-.065,eye:1.17,depth:.44},
  jesko:{x:-.315,z:-.27,eye:1.036}
};
function animateWindows(dt){
  windowOpen+=(Number(windowDown)-windowOpen)*(1-Math.exp(-dt*5));
  state.windowOpen=windowOpen;
  for(const {pane,base,drop,merged} of bodyPivot.userData.panes||[]){
    pane.position.y=base-drop*windowOpen*(merged?.32:1);
    pane.material.opacity=.23*(1-(merged?windowOpen:windowOpen**3));
    pane.visible=windowOpen<.995;
  }

}
