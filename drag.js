// The front bumper sits at the timing line. Lock the drivetrain until green.
let dragRun=null;
function clearDrag(notify=true){
  if(notify&&(waiting||dragRun?.pvp))socket?.emit('withdraw');
  freeDriver(dragRun?.ai);dragRun=null;waiting=false;
  $('raceClock').hidden=true;
  for(const m of treeLights)m.color.setHex(0x191e25);
}
function beginDrag(match){
  if(!staging()||dragRun){if(match)socket?.emit('withdraw');return}
  stageCar(match?.lane||0);
  const model=activeCar.id;
  const ai=match?null:cloneDriver(model,0xb42a24);
  if(ai)ai.position.set(stripX+4,0,z);
  dragRun={pvp:!!match,lane:match?.lane||0,green:match?.green||netTime()+3000,ai,model,aiSpeed:0,aiDistance:0,
    reaction:null,hundred:null,top:0,aiTime:null,time:null};
  $('raceClock').hidden=false;
  $('onlineLabel').disabled=true;$('stageActions').hidden=true;
}
function finishCard(title){
  const d=dragRun;if(!d)return;
  const sec=n=>n==null?'—':n.toFixed(3)+' s';
  $('finishHeadline').textContent=title;
  $('finishStats').textContent='Reaction  '+sec(d.reaction)+'\n0–100 km/h  '+sec(d.hundred)+'\n¼ mile  '+sec(d.time)+'\nTop speed  '+Math.round(d.top)+' km/h'+(d.aiTime?'\nRival ET  '+sec(d.aiTime):'');
  clearDrag(false);clearInputs();v=0;DXAudio.hush();$('finishDX').showModal();
}
function dragLock(gas){
  const d=dragRun;if(!d)return false;
  if(d.pending)return true;
  const t=(netTime()-d.green)*.001;
  const signal=t< -1?0:t<0?1:2;
  treeLights.forEach((m,i)=>m.color.setHex(i===signal?[0xff1805,0xffac00,0x2dfc72][i]:0x171a21));
  const clock=$('raceClock');
  clock.style.color=['#ff826d','#ffe282','#83ffb6'][signal];
  if(t<0){
    clock.textContent=signal?'READY':'STAGED · WAIT';
    if(gas){
      if(d.pvp){socket.emit('jump',d.id);d.pending=true;return true}
      finishCard('False start · You lose');
    }
    return true;
  }
  if(d.reaction===null&&gas)d.reaction=t;
  clock.textContent=d.time?'Waiting for rival':t<.8?'GO':t.toFixed(2)+' s';
  return !!d.time;
}
function dragTick(dt){
  const d=dragRun;
  $('onlineLabel').disabled=!!d;
  const ready=staging()&&!d;
  $('stageActions').hidden=!ready;
  $('pvpStart').hidden=!roomCode;
  $('pvpStart').textContent=waiting?'Cancel queue':'Race online';
  $('aiStart').hidden=waiting;
  if(waiting&&!ready){socket?.emit('withdraw');waiting=false}
  if(!d||d.pending)return;
  const t=(netTime()-d.green)*.001;if(t<0)return;
  if(d.ai&&t>.23&&!d.aiTime){
    const p=drivetrains[d.model];
    d.aiSpeed=min(p.top/3.6,d.aiSpeed+thrust(p,d.aiSpeed)*dt*.99);
    d.aiDistance+=d.aiSpeed*dt;d.ai.position.z=stageZ+2.41-d.aiDistance;
    const shift=p.gears.some(g=>abs(g-d.aiSpeed*3.6)<2.4);
    spinDriver(d.ai,d.aiSpeed*dt,0,false,shift||t>.25&&t<.55);
    if(d.aiDistance>=quarter)d.aiTime=t-.23-(d.aiDistance-quarter)/d.aiSpeed;

  }
  d.top=max(d.top,v*3.6);
  if(v>=100/3.6&&d.hundred===null)d.hundred=t-(d.reaction||0);
  if(abs(x-stripX)>9||z>stageZ+12||(d.lane?x<stripX:x>stripX)){
    if(d.pvp){
      socket.emit('withdraw');
      d.pending=true;
      return;
    }
    finishCard('Out of lane · You lose');
    return;
  }
  const distance=stageZ+2.41-z;
  if(!d.time&&distance>=quarter){
    d.time=t-(d.reaction||0)-(distance-quarter)/max(1,v);
    if(!d.pvp){finishCard(d.aiTime&&d.aiTime+.23<t?'Rival wins':'You win');return}
    sendPose(true);
    socket.emit('result',{id:d.id,reaction:d.reaction,hundred:d.hundred,time:d.time,top:d.top});
    v=0;
  }
  if(!d.pvp&&t>45)finishCard('Time expired');
}
function bindDrag(){
  $('aiStart').onclick=()=>beginDrag();
  $('pvpStart').onclick=()=>{if(waiting){socket.emit('withdraw');waiting=false}else if(socket?.connected&&staging()){sendPose(true);socket.emit('stage')}};
  $('finishClose').onclick=()=>{$('finishDX').close();stageCar()};
  $('finishDX').oncancel=e=>{e.preventDefault();$('finishClose').click()};
  $('jumpStrip').onclick=()=>{
    if(dragRun||!playing)return;
    endReveal();stageCar();parkStart=true;reset();
  };
  $('stripGo').onclick=()=>{
    if(swapping)return;
    D.mode=0;P.persist();parkStart=true;$('go').click();
  };
}
