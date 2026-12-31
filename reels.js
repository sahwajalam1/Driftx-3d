// DRIFTX 1.7 - insert before the cinema module placeholder.
// Uses the existing Three.js instance, renderer, RAF, smoke pool and player GLB.
const reels = (() => {
  const body=document.body, css=document.createElement('style');
  css.textContent=`
    #dxFilm,#dxFly {display:none}
    body.play:not(.photo) #dxFilm {display:flex;align-items:center;gap:4px;position:fixed;
      z-index:88;top:max(55px,calc(env(safe-area-inset-top) + 49px));left:50%;transform:translateX(-50%)}
    #dxFilm button,#dxFilm select {padding:0 10px;height:35px;min-width:36px;border-radius:18px;
      background:#0b101bd9;border:1px solid #ffffff38;color:#eef4ff;font:600 12px system-ui;
      touch-action:none;white-space:nowrap}
    #dxFilm select{max-width:105px}
    #dxFilm{max-width:96vw;justify-content:center;flex-wrap:wrap}
    #dxFilm [hidden]{display:none!important}
    #dxFilm svg{vertical-align:middle}
    body.dxClean #race,body.dxClean #nameplate,body.dxReplay #race{opacity:0!important}
    body.dxReplay #race,body.dxClean #race button:not([data-k]):not(#handwheel),
    body.dxClean #radar,body.dxClean #tags{pointer-events:none!important}
    body.dxClean #dxFilm>:not(#dxEye){display:none!important}
    body.dxClean #dxFilm{left:auto!important;right:max(7px,env(safe-area-inset-right));transform:none!important}
    body.dxClean #dxEye{opacity:.2;padding:0;background:none;border:none}
    body.play.dxFly:not(.photo) #dxFly{display:block;position:fixed;inset:0;touch-action:none;
      z-index:80;cursor:grab}
    body.dxFly #tools{z-index:81}
    @media(max-width:900px){#dxFilm button,#dxFilm select{padding:0 6px;font-size:11px}
      #dxFilm select{max-width:76px}}
    body.dxClean #dxFilm{top:auto!important;bottom:7px!important}
    body.dxReplay #race *{pointer-events:none!important}
    body.dxReplay:not(.dxClean) #dxFilm{top:auto;bottom:max(10px,env(safe-area-inset-bottom))}
  `;
  document.head.append(css);
  const bar=document.createElement('div'), pad=document.createElement('div');
  bar.id='dxFilm';pad.id='dxFly';
  bar.innerHTML=`
    <button id="dxEye" aria-label="Toggle HUD (H)"><svg width="19" height="18" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/>
      <circle cx="12" cy="12" r="3.4"/></svg></button>
    <button id="dxDrone" title="Aerial camera (V)">Drone</button>
    <button id="dxShot" hidden>Cam</button>
    <select id="dxTarget" aria-label="Tracking target" hidden></select>
    <button id="dxPlace" hidden>Reframe</button>
    <button id="dxLock" hidden>Lock</button>
    <button id="dxPlay">Replay</button>
    <button id="dxRate" hidden>1×</button>`;
  body.append(pad,bar);
  const eye=$('dxEye'),shot=$('dxShot'),focus=$('dxTarget'),place=$('dxPlace'),
    lock=$('dxLock'),play=$('dxPlay'),rate=$('dxRate');
  // 450 intervals and both endpoints, 11 floats per sample (~19.4 KiB).
  const Hz=30,N=451,stride=11,buf=new Float32Array(N*stride);
  const prevP=new T.Vector3(),prevQ=new T.Quaternion(),q=new T.Quaternion(),
    a=new T.Vector3(),b=new T.Vector3(),tmp=new T.Vector3(),aim=new T.Vector3(),
    tripod=new T.Vector3(),fly=new T.Vector3(),rot=new T.Euler(0,0,0,'YXZ');
  let count=0,head=0,frac=0,lastV=0,lastTurn=0,lastFlags=0,elapsed=0,slow=false,
    saved=null,locked=false,anchored=false,target='',nextList=0;
  const held=new Set(),touch=new Map();
  function push(p,r,steer,speed,flags){
    const j=head*stride;
    p.toArray(buf,j);r.toArray(buf,j+3);
    buf[j+7]=steer;buf[j+8]=speed;buf[j+9]=flags&1;buf[j+10]=(flags>>1)&1;
    head=(head+1)%N;count=Math.min(count+1,N);
  }
  function record(dt){
    if(dt<=0)return;
    const p=car.position,r=car.quaternion;
    const flags=Number(!!(state.brake||state.handbrake))|(Number(!!state.drift)<<1);
    if(count&&p.distanceToSquared(prevP)>400)count=head=frac=0;
    if(!count)push(p,r,turn,v,flags);
    else{
      const step=dt*Hz;
      frac+=step;
      while(frac>=1){
        frac--;
        const f=1-frac/step;
        tmp.lerpVectors(prevP,p,f);q.slerpQuaternions(prevQ,r,f);
        push(tmp,q,lastTurn+(turn-lastTurn)*f,lastV+(v-lastV)*f,f<.5?lastFlags:flags);
      }
    }
    prevP.copy(p);prevQ.copy(r);lastTurn=turn;lastV=v;lastFlags=flags;
  }
  function refresh(){
    const road=cam===3,drone=cam===4;
    body.classList.toggle('dxFly',drone&&!locked);
    body.classList.toggle('dxSpecial',road||drone);
    body.classList.toggle('dxReplay',!!saved);
    $('dxDrone').hidden=drone;
    shot.hidden=!saved&&!drone;
    shot.textContent=views[cam];
    lock.hidden=!drone;lock.textContent=locked?'Unlock':'Lock';
    place.hidden=!road;focus.hidden=!drone&&(!road||!!saved||!peers.size);
    rate.hidden=!saved;rate.textContent=slow?'0.5×':'1×';
    play.textContent=saved?'Exit':'Replay';
  }
  function clean(on){body.classList.toggle('dxClean',on)}
  eye.onclick=()=>clean(!body.classList.contains('dxClean'));
  function release(){held.clear();touch.clear()}
  let follow='',orbit=0;
  const rail=new T.Vector3(),anchor=new T.Vector3();
  $('dxDrone').onclick=()=>{if(playing&&!reveal)change(cam===4?0:4)};
  function change(i){
    follow='';
    release();locked=false;anchored=false;nextList=0;
    if(cam===4||i===4)clearInputs();
    if(i===4){
      fly.copy(car.position).add(tmp.set(4,6.8,12).applyQuaternion(car.quaternion));
      aim.copy(car.position);aim.y+=.8;
      rot.setFromRotationMatrix(new T.Matrix4().lookAt(fly,aim,camera.up),'YXZ');rot.z=0;
    }
    selectView(i);refresh();
  }
  views.push('Roadside','Drone');
  $('cam').onclick=shot.onclick=()=>{
    if(playing&&!reveal)change(saved?(cam===0?3:cam===3?4:0):(cam+1)%5);
  };
  lock.onclick=()=>{locked=!locked;follow='';nextList=0;release();clearInputs();refresh()};
  place.onclick=()=>{anchored=false};
  focus.onchange=()=>{
    if(cam===4){
      follow=focus.value;locked=!!follow;release();clearInputs();refresh();orbit=0;
    }else{target=focus.value;anchored=false}
    focus.blur();
  };
  function subject(id){
    if(id==='self')return car;
    if(id.startsWith('ai:'))return traffic[Number(id.slice(3))]?.obj;
    return peers.get(id)?.obj;
  }
  function droneSubjects(){
    const now=performance.now();if(now<nextList||document.activeElement===focus)return;
    nextList=now+500;
    const list=[['','Free fly'],['self','My car']];
    if(!saved){
      for(const [id,p] of peers)list.push([id,p.tag.textContent]);
      traffic.forEach((b,i)=>{if(b.obj.visible||follow==='ai:'+i)list.push(['ai:'+i,'AI '+(i+1)])});
    }
    if(follow&&!subject(follow)){follow='';locked=false;refresh()}
    if(focus.length!==list.length||list.some(([id],i)=>focus.options[i].value!==id))
      focus.replaceChildren(...list.map(([id,label])=>new Option(label,id)));
    focus.value=follow;
  }
  rate.onclick=()=>{slow=!slow;refresh()};
  function targets(){
    const now=performance.now();if(now<nextList)return;
    nextList=now+500;
    if(target&&!peers.has(target)){target='';anchored=false}
    if(document.activeElement===focus)return;
    const list=['',...peers.keys()];
    if(list.length!==focus.length||list.some((id,i)=>focus.options[i].value!==id)){
      focus.replaceChildren(new Option('My car',''));
      for(const [id,p] of peers)focus.add(new Option(p.tag.textContent,id));
      focus.value=target;
    }
    focus.hidden=!peers.size;
  }
  addEventListener('blur',release);
  addEventListener('keyup',e=>held.delete(e.code),true);
  addEventListener('keydown',e=>{
    if(!playing||reveal||window.DXUI.photo.on||document.querySelector('dialog[open]')||
       e.altKey||e.ctrlKey||e.metaKey||e.target.matches?.('input,textarea,select'))return;
    const key=e.code;
    if(key==='KeyV'){if(!e.repeat)$('dxDrone').click()}
    else if(key==='KeyH'){if(!e.repeat)eye.click()}
    else if(key==='KeyC'){if(!e.repeat)shot.click()}
    else if(cam===4&&key==='KeyL'){if(!e.repeat)lock.click()}
    else if(cam===4&&!locked&&['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft'].includes(key))held.add(key);
    else if(saved){if(key==='Escape')stop()}
    else return;
    e.stopImmediatePropagation();e.preventDefault();
  },true);
  pad.onpointerdown=e=>{
    pad.setPointerCapture(e.pointerId);
    touch.set(e.pointerId,{x:e.clientX,y:e.clientY,move:e.pointerType!=='mouse'&&e.clientX<innerWidth*.5,
      up:e.pointerType!=='mouse'&&e.clientX>innerWidth*.9,u:0,w:0});
  };
  pad.onpointermove=e=>{
    const t=touch.get(e.pointerId);if(!t)return;
    const u=e.clientX-t.x,w=e.clientY-t.y;
    if(t.move||t.up){t.u=clamp(u/55,-1,1);t.w=clamp(-w/55,-1,1)}
    else{
      rot.y-=u*.004;rot.x=clamp(rot.x-w*.004,-1.53,1.53);
      t.x=e.clientX;t.y=e.clientY;
    }
  };
  pad.onpointercancel=pad.onpointerup=pad.onlostpointercapture=e=>touch.delete(e.pointerId);
  function cameraStep(dt){
    if(cam===3){
      if(!saved)targets();
      const obj=(!saved&&peers.get(target)?.obj)||car;
      if(!anchored){
        tmp.set(0,0,-1).applyQuaternion(obj.quaternion);tmp.y=0;tmp.normalize();
        const ahead=clamp(16+Math.abs(obj===car?state.v:peers.get(target).p.speed)*.7,20,58);
        const p=obj.position;
        tripod.set(p.x+tmp.x*ahead-tmp.z*5.4,p.y,p.z+tmp.z*ahead+tmp.x*5.4);
        const ground=surfaceY(tripod.x,tripod.z,p.y,4);
        tripod.y=(Number.isFinite(ground)&&Math.abs(ground-p.y)<5?ground:p.y)+.72;
        aim.copy(p);aim.y+=.74;anchored=true;
      }
      tmp.copy(obj.position);tmp.y+=.74;
      aim.lerp(tmp,1-Math.exp(-38*dt));
      camera.position.copy(tripod);camera.lookAt(aim);camera.fov=40;
    }else if(cam===4){
      droneSubjects();
      const tracked=follow&&subject(follow);
      if(tracked){
        orbit+=dt*.23;
        anchor.copy(tracked.position);anchor.y+=.8;
        rail.set(12*Math.sin(orbit),6.4,12*Math.cos(orbit)).applyQuaternion(tracked.quaternion).add(anchor);
        if(fly.distanceToSquared(rail)>6400)fly.copy(rail);
        else fly.lerp(rail,1-Math.exp(-dt*4.6));
        aim.lerp(anchor,1-Math.exp(-dt*13));
        if(aim.distanceToSquared(anchor)>900)aim.copy(anchor);
        rot.setFromRotationMatrix(new T.Matrix4().lookAt(fly,aim,camera.up),'YXZ');rot.z=0;
      }else if(!locked){
        let side=held.has('KeyD')-held.has('KeyA'),forward=held.has('KeyW')-held.has('KeyS'),
          rise=held.has('KeyE')-held.has('KeyQ');
        for(const t of touch.values()){
          if(t.move){side+=t.u;forward+=t.w}else if(t.up)rise+=t.w;
        }
        const m=dt*(held.has('ShiftLeft')?34:11)/Math.max(1,Math.hypot(side,forward,rise));
        fly.x+=m*(side*Math.cos(rot.y)-forward*Math.sin(rot.y));
        fly.z-=m*(side*Math.sin(rot.y)+forward*Math.cos(rot.y));fly.y+=m*rise;
      }
      camera.position.copy(fly);camera.quaternion.setFromEuler(rot);camera.fov=48;
    }else if(saved){
      tmp.set(0,0,1).applyQuaternion(car.quaternion);tmp.y=0;tmp.normalize();
      camera.position.copy(car.position).addScaledVector(tmp,7.5);camera.position.y+=1.95;
      aim.copy(car.position).addScaledVector(tmp,-2);aim.y+=.85;
      camera.lookAt(aim);camera.fov=43;
    }
    disc.lookAt(camera.position);
  }
  function start(){
    if(!playing||saved||reveal||dragRun||waiting||count<2){
      play.textContent=dragRun||waiting?'Finish race':'Recording…';
      setTimeout(refresh,1200);return;
    }
    saved={p:car.position.clone(),q:car.quaternion.clone(),state:{...state},mode:cam,
      camera:camera.position.clone(),rotation:camera.quaternion.clone(),fov:camera.fov,
      wheels:axles.map(w=>[w.steer.rotation.y,w.spin.rotation.x]),district:district?.visible};
    clearInputs();window.DXAudio.hush();gfx?.reset();
    elapsed=0;slow=false;updateCabin(false);cockpit.hidden=true;
    change(0);transition=null;
  }
  function stop(){
    if(!saved)return;
    const s=saved;saved=null;clearInputs();release();clean(false);
    car.position.copy(s.p);car.quaternion.copy(s.q);Object.assign(state,s.state);
    if(district)district.visible=s.district;
    camera.position.copy(s.camera);camera.quaternion.copy(s.rotation);camera.fov=s.fov;
    camera.updateProjectionMatrix();gfx?.reset();rollCar(turn,state.brake,0,0);
    axles.forEach((w,i)=>{w.steer.rotation.y=s.wheels[i][0];w.spin.rotation.x=s.wheels[i][1]});
    change(s.mode);transition=null;updateCabin(cam===2);
  }
  play.onclick=()=>saved?stop():start();
  function playback(dt){
    if(!saved)return false;
    const step=dt*(slow?.5:1);
    const frame=Math.min(count-1,elapsed*Hz),i=Math.floor(frame),f=frame-i;
    const j=((head-count+N+i)%N)*stride,k=i===count-1?j:(j+stride)%(N*stride);
    car.position.lerpVectors(a.fromArray(buf,j),b.fromArray(buf,k),f);
    car.quaternion.fromArray(buf,j+3).slerp(q.fromArray(buf,k+3),f);
    const u=f<.5?j:k;
    state.x=car.position.x;state.z=car.position.z;state.elevation=car.position.y;
    state.yaw=state.heading=car.rotation.y;
    state.v=buf[j+8]+(buf[k+8]-buf[j+8])*f;
    state.brake=!!buf[u+9];state.drift=!!buf[u+10];
    state.gas=state.hit=state.boost=state.handbrake=false;
    if(district)district.visible=!!M.cityStart&&state.z> -2520&&state.z< -24&&(M.tokyo||Math.abs(state.x)<1280);
    rollCar(buf[j+7]+(buf[k+7]-buf[j+7])*f,state.brake,state.v*step,step);
    cameraStep(dt);blendView(dt);camera.updateProjectionMatrix();
    draw(step);
    elapsed+=step;
    if(frame>=count-1)stop();
    return true;
  }
  function resetFilm(){
    stop();release();clean(false);head=count=frac=0;target='';anchored=false;
    if(cam>2)change(0);
    refresh();
  }
  refresh();
  return {reset:resetFilm,playback,live(dt){record(dt);if(cam>=3)cameraStep(dt)}};
})();
