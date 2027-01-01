// Render Web Service, one instance. GET /healthz is the health check.
// Optional FRONTEND_ORIGINS is a comma-separated list of allowed browser origins.
'use strict';
const http = require('node:http'),fs=require('node:fs'),path=require('node:path');
const {randomInt, randomUUID} = require('node:crypto');
const {Server} = require('socket.io');
const origins = (process.env.FRONTEND_ORIGINS || '').split(',').map(s=>s.trim()).filter(Boolean);
const types={html:'text/html',js:'application/javascript',json:'application/json',wasm:'application/wasm',png:'image/png',jpg:'image/jpeg',glb:'model/gltf-binary',txt:'text/plain',md:'text/plain'};
const server=http.createServer((req,res)=>{
  if(req.url==='/healthz'){res.end('OK');return}
  let file=req.url.split('?')[0].slice(1)||'index.html';
  if(!/^(index\.html|eldoriya\.html|city_map\.glb|ELDORIYA_CITY\.glb|car\.glb|credits\.html|manifest\.json|version\.json|sw\.js|icon-[a-z0-9]+\.png|[A-Z-]+\.(txt|md)|(draco|maps|textures|hdri|models)\/[\w.-]+)$/.test(file)||file.includes('..')||!['HEAD','GET'].includes(req.method)){
    res.writeHead(404);res.end();return;
  }
  const target=path.join(__dirname,file);
  fs.stat(target,(err,s)=>{
    if(err||!s.isFile()){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':types[file.split('.').pop()]||'application/octet-stream','Content-Length':s.size,'X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD')res.end();else fs.createReadStream(target).on('error',()=>res.destroy()).pipe(res);
  });
});
const io = new Server(server,{
  transports:['websocket'], serveClient:false, maxHttpBufferSize:4096,
  pingInterval:8000, pingTimeout:6000,
  allowRequest:(req,done)=>done(null,!origins.length || origins.includes(req.headers.origin))
});
const rooms = new Map();
const num = (a,n)=>Number.isFinite(a) && Math.abs(a)<=n;
const vec = (a,n,b)=>Array.isArray(a) && a.length===n && a.every(v=>num(v,b));
function code(){
  const start=randomInt(9000);
  for(let i=0;i<9000;i++){
    const k=String(1000+(start+i)%9000);
    if(!rooms.has(k))return k;
  }
}
function staged(s){
  const p=s.data.pose;
  if(!p || Date.now()-s.data.last>1600)return false;
  const [x,y,z]=p.position;
  return Math.abs(x+810)<8 && Math.abs(y)<1 && z>=-2632 && z<=-2613 && Math.abs(p.speed)<2;
}
function setQueue(s,on){
  s.data.ready=on;
  s.emit('queue',on);
}
function end(r,reason,winner=null){
  const race=r.race;
  if(!race)return;
  r.race=null;
  const results=race.pair.map(s=>({id:s.id,username:s.data.name,...race.times.get(s.id)}));
  for(const s of race.pair)s.emit('verdict',{id:race.id,reason,winner,results});
}
function withdraw(r,s,reason){
  if(s.data.ready)setQueue(s,false);
  if(r.race?.pair.includes(s))end(r,reason,r.race.pair.find(a=>a!==s).id);
}
function pairUp(r){
  if(r.race)return;
  const pair=[...r.clients].filter(s=>s.data.ready && staged(s)).slice(0,2);
  if(pair.length!==2)return;
  // Preserve left/right order, separating cars even if both used the shortcut.
  pair.sort((a,b)=>a.data.pose.position[0]-b.data.pose.position[0]);
  const id=randomUUID(),green=Date.now()+4000;
  r.race={id,green,pair,times:new Map()};
  pair.forEach((s,lane)=>{setQueue(s,false);s.emit('startDrag',{id,green,lane})});
}
io.on('connection',s=>{
  const a=s.handshake.auth||{};
  const fail=msg=>{s.emit('denied',msg);s.disconnect(true)};
  if(![14,15].includes(a.map) || !['create','join','public'].includes(a.mode))return fail('Invalid world');
  const key=a.mode==='public'?'public-'+a.map:a.mode==='create'?code():String(a.code);
  if(!key || (a.mode==='join' && !/^\d{4}$/.test(key)))return fail('Enter a 4-digit code');
  if(!rooms.has(key)){
    if(a.mode==='join')return fail('Room not found');
    rooms.set(key,{map:a.map,clients:new Set(),race:null});
  }
  const r=rooms.get(key);
  if(a.map!==r.map)return fail('Choose the same city as your friend');
  if(r.clients.size>=12)return fail('World full');
  const name=String(a.username||'').replace(/[\x00-\x1f\x7f]/g,'').trim().slice(0,18)||'Driver';
  r.clients.add(s);
  s.data.name=name;
  s.join(key);
  s.emit('joined',{roomCode:key});
  io.to(key).emit('count',r.clients.size);
  let last=0;
  s.on('clock',ack=>{if(typeof ack==='function')ack(Date.now())});
  s.on('pose',p=>{
    const now=Date.now();
    if(now-last<20 || !p)return;
    last=now;
    if(!['bmw','supra','jesko'].includes(p.carModel) || typeof p.paintColor!=='string' ||
       !/^#[0-9a-f]{6}$/i.test(p.paintColor) || !vec(p.position,3,10000) ||
       !vec(p.quaternion,4,1.01) || Math.abs(Math.hypot(...p.quaternion)-1)>.03 ||
       !num(p.speed,160) || !num(p.wheelSteer,1.01))return;
    s.data.last=now;
    s.data.pose={id:s.id,username:name,roomCode:key,carModel:p.carModel,paintColor:p.paintColor,
      position:p.position,quaternion:p.quaternion,wheelSteer:p.wheelSteer,speed:p.speed,
      isBraking:!!p.isBraking,isDrifting:!!p.isDrifting,isBoosting:!!p.isBoosting};
    if(s.data.ready&&!staged(s))setQueue(s,false);
    // Only the active traffic host publishes the eight lane cursors.
    if(s===r.host && Array.isArray(p.ai) && [3,8].includes(p.ai.length) &&
       p.ai.every(t=>vec(t,4,500)&&t[0]>=0&&t[0]<=1&&t[1]>=0&&t[1]<=30)){
      r.ai=p.ai;
    }
  });
  s.on('stage',()=>{
    if(r.race || !staged(s))return s.emit('notice',r.race?'Strip busy':'Stop in the staging box');
    setQueue(s,true);pairUp(r);
  });
  s.on('withdraw',()=>withdraw(r,s,'Forfeit'));
  s.on('jump',id=>{if(r.race?.id===id)withdraw(r,s,'False start')});
  // Casual timing: compare both reaction + elapsed times, never packet arrival order.
  s.on('result',p=>{
    const race=r.race;
    if(!p || !race || race.id!==p.id || !race.pair.includes(s) || race.times.has(s.id))return;
    const {reaction,hundred,time,top}=p,total=reaction+time;
    if(!num(reaction,45)||reaction<0||!num(time,45)||time<2.5||!num(top,580)||top<0||
       (hundred!==null&&(!num(hundred,time)||hundred<0)) ||
       total*1000>Date.now()-race.green+600 || !s.data.pose || s.data.pose.position[2]>-3015)return;
    race.times.set(s.id,{reaction,hundred,time,top,total});
    if(race.times.size===2){
      const [a,b]=race.pair,d=race.times.get(a.id).total-race.times.get(b.id).total;
      end(r,'Finished',Math.abs(d)<.001?null:d<0?a.id:b.id);
    }
  });
  s.on('disconnect',()=>{
    withdraw(r,s,'Disconnected');r.clients.delete(s);
    if(!r.clients.size)rooms.delete(key);
    else io.to(key).emit('count',r.clients.size);
  });
});
const tick=setInterval(()=>{
  const now=Date.now();
  for(const [key,r] of rooms){
    const list=[];
    for(const s of r.clients){
      if(s.data.ready&&!staged(s))setQueue(s,false);
      if(now-s.data.last<1800)list.push(s);
    }
    if(!list.includes(r.host)){r.host=list[0];r.ai=null}
    const race=r.race;
    if(race && now>race.green+45000)end(r,'Timeout',race.times.keys().next().value||null);
    io.to(key).volatile.emit('snapshot',{players:list.map(s=>s.data.pose),host:r.host?.id,ai:r.ai});
  }
},50);
tick.unref();
module.exports={io,server};
if(require.main===module)server.listen(Number(process.env.PORT)||3000,'0.0.0.0');
