const assert=require('node:assert/strict'),{server,io}=require('../server.js'),client=require('socket.io-client').io;
const wait=(s,name,filter=()=>true)=>new Promise((ok,fail)=>{
 const timeout=setTimeout(()=>fail(Error(name+' timed out')),3500);
 function on(p){if(filter(p)){clearTimeout(timeout);s.off(name,on);ok(p)}}
 s.on(name,on);
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const open=auth=>client('http://127.0.0.1:'+server.address().port,{transports:['websocket'],auth:{map:14,...auth}});
 const host=open({mode:'create',username:'Pilot'});
 let guest;
 try{
   const {roomCode}=await wait(host,'joined');
   assert.match(roomCode,/^\d{4}$/);
   guest=open({mode:'join',username:'Friend',code:roomCode});
   assert.equal((await wait(guest,'joined')).roomCode,roomCode);
   const pose={carModel:'bmw',paintColor:'#303030',position:[-880,0,-2240],quaternion:[0,0,0,1],speed:10,wheelSteer:0,isDrifting:true};
   host.emit('pose',pose);guest.emit('pose',pose);
   await wait(guest,'snapshot',s=>s.host===host.id&&s.players.length===2);
   const ai=[[.1,10,0,0],[.2,12,1,0],[.65,14,0,0]];
   // Mirror the 20 Hz client so the new pose clears the existing 20 ms server guard.
   await new Promise(resolve=>setTimeout(resolve,50));
   host.emit('pose',{...pose,ai});
   const state=await wait(guest,'snapshot',s=>!!s.ai);
   assert.deepEqual(state.ai,ai);
   assert(state.players.some(p=>p.username==='Pilot'&&p.isDrifting));
   host.disconnect();
   await wait(guest,'snapshot',s=>s.host===guest.id);
   console.log('PASS private code, two drivers, three shared AI cars and host handoff');
 }finally{host.disconnect();guest?.disconnect();io.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
