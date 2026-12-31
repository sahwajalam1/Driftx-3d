// Game time only. Ghost storage contains flat [x,z,yaw] triples at 10 Hz.
function createChallenge(){
  let streak=0,multiplier=1,noticeTimer;
  let samples=[],best=[],lapTime=0,angle=0,progress=0,ghost,prev;
  const lapKey='dxLap2-'+DXPlay.mapIndex;
  const driftKey='dxDrift2-'+DXPlay.mapIndex;
  let lapBest=false;
  const limit=6000; // up to ten minutes per lap
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function announce(text){
    const el=$('reward');
    el.textContent=text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>el.classList.remove('show'),1400);
  }
  let flight=null,scorePulse=null;
  function bankPop(total,mult){
    const chip=$('bankPop'),target=$('points');
    if(!chip.animate||matchMedia('(prefers-reduced-motion: reduce)').matches){
      announce('+'+total+'  DRIFT  ×'+mult);return;
    }
    flight?.cancel();scorePulse?.cancel();
    chip.textContent=chip.dataset.label='×'+mult+'  +'+total;
    chip.hidden=false;
    target.textContent=String(points);
    const rect=target.getBoundingClientRect();
    const startX=innerWidth*.5,startY=Math.max(88,innerHeight*.25);
    const endX=rect.left+rect.width*.5,endY=rect.top+rect.height*.5;
    const pose=(x,y,k)=>'translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) scale('+k+')';
    flight=chip.animate([
      {transform:pose(startX,startY+9,.8),opacity:0},
      {transform:pose(startX,startY,1),opacity:1,offset:.16},
      {transform:pose(startX,startY,1),opacity:1,offset:.51,easing:'cubic-bezier(.52,0,.3,1)'},
      {transform:pose(endX,endY,.52),opacity:.85,offset:.94},
      {transform:pose(endX,endY,.38),opacity:0}
    ],{duration:860,easing:'linear'});
    flight.onfinish=()=>{
      chip.hidden=true;flight=null;
      scorePulse=target.animate([{color:'#ffe2ac',transform:'scale(1.15)',textShadow:'0 0 12px #ffc770'},
        {color:'#fff',transform:'scale(1)',textShadow:'0 1px 5px #0007'}],{duration:360,easing:'ease-out'});
    };
  }
  function clearCombo(){
    streak=combo=delay=0;multiplier=1;
  }
  function collide(){
    if(combo>=1)announce('COMBO LOST');
    clearCombo();
    $('chain').textContent='';
  }
  function score(dt,slip,bonus){
    if(state.hit){collide();return}
    if(state.drift){
      streak+=dt;
      multiplier=streak>=6?5:streak>=3?3:streak>=1.5?2:1;
      combo+=slip*v*dt*14*bonus*multiplier;
      delay=.8;
    }else if(combo && (delay-=dt)<=0){
      const total=Math.floor(combo);
      points+=total;
      // Before completing a lap, replay the approach to the best banked drift.
      save.driftBest??={};
      if(!lapBest&&total>(save.driftBest[DXPlay.mapIndex]||0)&&samples.length>=6&&samples.length<limit*3){
        try{
          localStorage.setItem(driftKey,JSON.stringify(samples));
          save.driftBest[DXPlay.mapIndex]=total;
        }catch{}
      }
      DXPlay.earn(combo/10);
      if(multiplier>1)bankPop(total,multiplier);
      clearCombo();
      save.best=max(points,save.best);persist();
    }
    $('chain').textContent=combo?'DRIFT  +'+Math.floor(combo)+'   ×'+multiplier:
      runTime<5?'TURN + TAP BRAKE':'';
  }
  // Enter near the front, pass the centre, then clear the opposite bumper.
  function pass(b,along,lateral,length){
    const sign=Math.sign(along);
    if(lateral<2.08 && abs(along)<length){b.blocked=true;b.approach=0}
    if(abs(along)>length+8||lateral>6){
      b.blocked=false;b.approach=0;b.closePass=false;return false;
    }
    if(b.blocked||state.hit||cooldown>0||v<80/3.6){
      b.approach=0;b.closePass=false;return false;
    }
    if(!b.approach&&abs(along)>length){b.approach=sign;b.closePass=false}
    if(b.approach&&abs(along)<=length&&lateral>=2.08&&lateral<=3.08)b.closePass=true;
    if(b.approach&&sign!==b.approach&&abs(along)>length){
      b.blocked=true;b.approach=0;return b.closePass;
    }
    return false;
  }
  function near(count){
    if(!count||state.hit)return;
    points+=100*count;
    save.best=max(points,save.best);persist();
    announce('+'+100*count+' NEAR MISS');
  }
  function makeGhost(){
    // Bake the M4 silhouette once into a single draw call, sharing no materials.
    const xyz=[],point=new T.Vector3(),local=new T.Matrix4();
    car.updateMatrixWorld(true);
    const inverse=car.matrixWorld.clone().invert();
    car.traverse(o=>{
      if(!o.isMesh||!/painttnr|carpaint|mm_ext1|mm_windows|tire|tyre|glasswind|^glass$|^sidetyre$|^red_glass$|^emit$/i.test(o.material.name))return;
      local.multiplyMatrices(inverse,o.matrixWorld);
      const g=o.geometry,p=g.attributes.position,idx=g.index;
      for(let i=0;i<(idx?idx.count:p.count);i++){
        point.fromBufferAttribute(p,idx?idx.getX(i):i).applyMatrix4(local);
        xyz.push(point.x,point.y,point.z);
      }
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.computeVertexNormals();
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`varying float rim;void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        rim=pow(1.-abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz))),2.);
        gl_Position=projectionMatrix*p;}`,
      fragmentShader:`varying float rim;void main(){
        gl_FragColor=vec4(.025,.74+rim*.24,1.,.16+rim*.52);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    });
    ghost=new T.Mesh(geo,material);ghost.visible=false;world.add(ghost);
  }
  function label(){
    $('ghostTime').textContent=!best.length?'':lapBest?'GHOST  '+((best.length/3-1)/10).toFixed(1)+' s':'DRIFT GHOST';
  }
  function reset(){
    flight?.cancel();scorePulse?.cancel();$('bankPop').hidden=true;
    clearCombo();$('reward').classList.remove('show');
    if(ghost)ghost.visible=false;
    lapTime=progress=angle=0;
    prev=[x,z,yaw];samples=prev.slice();
    try{
      const lap=localStorage.getItem(lapKey);
      const data=JSON.parse(lap||localStorage.getItem(driftKey));
      if(Array.isArray(data)&&data.length>=6&&data.length%3===0&&data.length<=limit*3&&data.every(Number.isFinite)){best=data;lapBest=!!lap;}
    }catch{}
    label();
  }
  function pack(a,b,c){return [Math.round(a*100)/100,Math.round(b*100)/100,Math.round(c*10000)/10000]}
  function replay(dt){
    if(dt<=0)return;
    lapTime+=dt;
    const a=Math.atan2(z,x);
    progress+=wrap(angle-a);angle=a;
    const frame=lapTime*10,j=Math.floor(frame)*3,t=frame%1;
    if(best.length&&!ghost)makeGhost();
    if(ghost){
      ghost.visible=j+5<best.length;
      if(ghost.visible){
        const gx=best[j]+(best[j+3]-best[j])*t,gz=best[j+1]+(best[j+4]-best[j+1])*t;
        ghost.visible=Math.hypot(gx-x,gz-z)>2;
        ghost.position.set(gx,surfaceY(gx,gz)+.025,gz);
        ghost.rotation.y=best[j+2]+wrap(best[j+5]-best[j+2])*t;
        slope(ghost,ghost.rotation.y);
      }
    }
    while(samples.length<limit*3&&samples.length/3<=frame){
      const f=clamp(1-(frame-samples.length/3)/(10*dt),0,1);
      samples.push(...pack(prev[0]+(x-prev[0])*f,prev[1]+(z-prev[1])*f,prev[2]+wrap(yaw-prev[2])*f));
    }
    prev=[x,z,yaw];
    if(progress>=tau){
      if(t>.5)samples.push(...pack(x,z,yaw));
      if(samples.length<limit*3&&(!lapBest||samples.length<best.length)){
        best=samples;lapBest=true;
        try{localStorage.setItem(lapKey,JSON.stringify(best));localStorage.removeItem(driftKey);announce('NEW BEST LAP')}
        catch{announce('BEST LAP · SESSION ONLY')}
        label();
      }
      samples=pack(x,z,yaw);lapTime=0;progress-=tau;
    }
  }
  return {reset,score,pass,near,replay,collide};
}
const challenge=createChallenge();
