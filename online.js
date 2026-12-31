// DRIFTX 1.7. The bundled socket.min.js supplies window.io.
const FRIENDS_URL = ''; // Optional: https://your-service.onrender.com
let socket=null,serverOffset=0,lastSend=-Infinity,waiting=false;
let roomCode='',trafficFrame=null,clockTimer=null,onlineCount=0;
const peers=new Map();
const netTime=()=>Date.now()+serverOffset;
function dropPeer(id){
  const p=peers.get(id);if(!p)return;
  freeDriver(p.obj);p.tag.remove();peers.delete(id);
}
function roomStatus(message){
  $('onlineLabel').textContent=roomCode?'Online Players · '+onlineCount:'Online';
  $('netStatus').textContent=message || (roomCode.startsWith('public-')?'Public World':'Room '+roomCode)+' · '+onlineCount+' online';
}
function disconnectRoom(message='Offline · AI available'){
  const old=socket;socket=null;
  clearInterval(clockTimer);old?.removeAllListeners();old?.disconnect();
  if(dragRun?.pvp){clearDrag(false);clearInputs();v=0;stageCar()}
  waiting=false;roomCode='';trafficFrame=null;onlineCount=0;
  for(const id of peers.keys())dropPeer(id);
  roomStatus(message);
}
function connectRoom(mode){
  if(!playing||!M.cityStart||D.mode)return roomStatus('Start city Free Roam first');
  if(dragRun)return roomStatus('Finish the race first');
  const code=$('roomDX').value.trim(),username=$('nameDX').value.trim()||'Driver';
  if(mode==='join'&&!/^\d{4}$/.test(code))return roomStatus('Enter four digits');
  let url;
  try{
    url=new URL($('hostDX').value.trim()||FRIENDS_URL||location.origin);
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error();
  }catch{return roomStatus('Enter your HTTPS server URL')}
  disconnectRoom('Connecting…');
  try{localStorage.dxFriends=JSON.stringify([url.origin,username])}catch{}
  if(typeof window.io!=='function')return roomStatus('Offline · Socket.IO unavailable');
  let s;
  try{
    s=socket=window.io(url.origin,{forceNew:true,transports:['websocket'],reconnection:false,
      timeout:30000,auth:{username,mode,code,map:P.mapIndex}});
  }catch{return disconnectRoom('Offline · Check server URL')}
  const offline=()=>{if(socket===s)disconnectRoom('Offline · AI available')};
  s.on('connect_error',offline);s.on('disconnect',offline);
  s.on('denied',msg=>disconnectRoom(msg));
  s.on('notice',msg=>{waiting=false;$('pvpStart').textContent=msg;roomStatus(msg)});
  let best=Infinity;
  function sync(){
    if(socket!==s||!s.connected)return;
    const t=Date.now();
    s.timeout(3000).emit('clock',(err,stamp)=>{
      const now=Date.now();
      if(err||socket!==s||dragRun||now-t>=best)return;
      best=now-t;serverOffset=stamp-(now+t)/2;
    });
  }
  s.on('joined',data=>{
    roomCode=data.roomCode;lastSend=-Infinity;
    if(mode!=='public')$('roomDX').value=roomCode;
    if(traffic.length!==(isMobile?3:8)||!traffic[0]?.npc)startTraffic();
    sync();setTimeout(sync,350);setTimeout(sync,950);
    clockTimer=setInterval(()=>{best=Infinity;sync()},15000);
    roomStatus();
  });
  s.on('count',n=>{onlineCount=n;roomStatus()});
  s.on('queue',on=>waiting=on);
  s.on('startDrag',r=>{
    waiting=false;
    if($('panel').open||$('networkDX').open||document.hidden||!staging()||dragRun){
      s.emit('withdraw');return;
    }
    beginDrag(r);dragRun.id=r.id;
  });
  s.on('verdict',r=>{
    if(!dragRun?.pvp||r.id!==dragRun.id)return;
    const winner=r.results.find(p=>p.id===r.winner);
    finishCard((winner?'Winner · '+winner.username+(winner.id===s.id?' (you)':' (rival)'):'Draw')+' · '+r.reason);
    const sec=n=>n==null?'—':n.toFixed(3)+' s';
    $('finishStats').style.whiteSpace='pre-line';
    $('finishStats').textContent=r.results.map(p=>p.username+(p.id===s.id?' (you)':'')+
      '\nReaction '+sec(p.reaction)+' · 0–100 km/h '+sec(p.hundred)+
      '\n¼ mile '+sec(p.time)+' · '+(p.top==null?'—':Math.round(p.top)+' km/h')).join('\n\n');
  });
  s.on('snapshot',({players:list,host,ai})=>{
    trafficFrame=host===s.id?null:ai;
    const ids=new Set();
    for(const p of list){
      if(p.id===s.id)continue;
      ids.add(p.id);
      let b=peers.get(p.id);
      if(!b||b.obj.userData.model!==p.carModel){
        dropPeer(p.id);
        const obj=cloneDriver(p.carModel,p.paintColor),tag=document.createElement('span');
        tag.className='peer';tag.textContent=p.username;$('tags').append(tag);
        obj.position.fromArray(p.position);obj.quaternion.fromArray(p.quaternion);
        b={obj,tag,pos:new T.Vector3(),rot:new T.Quaternion(),screen:new T.Vector3()};
        peers.set(p.id,b);
      }
      b.p=p;b.pos.fromArray(p.position);b.rot.fromArray(p.quaternion).normalize();
      b.obj.children[0].material.color.set(p.paintColor);
    }
    for(const id of peers.keys())if(!ids.has(id))dropPeer(id);
  });
}
function sendPose(reliable=false){
  if(!socket?.connected||!roomCode)return;
  const ai=trafficFrame?undefined:traffic.filter(b=>b.npc).map(b=>[
    clamp(b.p/b.path.getLength(),0,1),b.speed,+!!b.braking,+!!b.wait]);
  (reliable?socket:socket.volatile).emit('pose',{carModel:activeCar.id,paintColor:'#'+paint.color.getHexString(),
    position:car.position.toArray(),quaternion:car.quaternion.toArray(),speed:v,wheelSteer:turn,
    isBraking:!!(state.brake||state.handbrake),isDrifting:!!state.drift,isBoosting:!!state.boost,ai});
}
function netFrame(dt){
  if(!socket?.connected||!roomCode)return;
  const now=performance.now();
  if(now-lastSend>=50){lastSend=now-(now-lastSend<100?(now-lastSend)%50:0);sendPose()}
  camera.updateMatrixWorld();
  for(const b of peers.values()){
    const {p,obj,screen,tag}=b;
    const k=obj.position.distanceToSquared(b.pos)>900?1:1-Math.exp(-dt*16);
    obj.position.lerp(b.pos,k);obj.quaternion.slerp(b.rot,k);
    obj.visible=!mobileTraffic||obj.position.distanceToSquared(camera.position)<32400;
    if(!obj.visible){tag.hidden=true;continue}
    spinDriver(obj,p.speed*dt,p.wheelSteer,p.isBraking,p.isBoosting);
    if(p.isDrifting&&now>=(b.nextPuff||0)&&obj.position.distanceToSquared(car.position)<4900){b.nextPuff=now+100;window.dxPeerSmoke?.(obj,p.speed)}
    if(document.body.classList.contains('dxClean'))continue;
    if(mobileTraffic&&now<(b.nextLabel||0))continue;
    b.nextLabel=now+50;
    screen.copy(obj.position);screen.y+=2.1;screen.project(camera);
    tag.hidden=screen.z>1||screen.z<0||abs(screen.x)>1||abs(screen.y)>1||obj.position.distanceToSquared(camera.position)>14400;
    if(!tag.hidden)tag.style.transform='translate(-50%,-100%) translate('+((screen.x+1)*innerWidth/2)+'px,'+((1-screen.y)*innerHeight/2)+'px)';
  }
}
function bindRoom(){
  const card=$('networkDX'),input=$('roomDX');
  card.querySelector('h2').textContent='Multiplayer';
  input.maxLength=4;input.inputMode='numeric';input.placeholder='0000';
  input.oninput=()=>input.value=input.value.replace(/\D/g,'').slice(0,4);
  $('hostDX').value=FRIENDS_URL;
  try{const [host,name]=JSON.parse(localStorage.dxFriends);$('hostDX').value=host;$('nameDX').value=name}catch{}
  const buttons=document.createElement('div');
  buttons.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:5px';
  card.append(buttons);
  for(const [mode,text] of [['create','Create Private Room'],['join','Join Room'],['public','Join Public World'],['leave','Disconnect']]){
    const b=mode==='join'?$('netJoin'):mode==='leave'?$('netLeave'):document.createElement('button');
    if(!b.id)b.id='friends-'+mode;b.textContent=text;
    b.onclick=()=>mode==='leave'?disconnectRoom():connectRoom(mode);
    buttons.append(b);
  }
  const open=()=>{
    if(dragRun)return;
    if(waiting){socket?.emit('withdraw');waiting=false}
    if($('panel').open)$('panel').close();
    clearInputs();card.showModal();
    if(!playing||!M.cityStart||D.mode)roomStatus('Start Tokyo or Hongcity Free Roam first');
  };
  const button=document.createElement('button');
  button.textContent='Multiplayer';button.onclick=open;
  $('dismiss').before(button);
  $('onlineLabel').onclick=open;
  $('netClose').onclick=()=>card.close();
  card.addEventListener('keydown',e=>e.stopPropagation());
  card.addEventListener('click',e=>{if(e.target===card){
    const r=card.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)card.close();
  }});
}
