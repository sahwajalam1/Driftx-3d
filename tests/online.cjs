const {server,io}=require('../server.js'),{io:client}=require('socket.io-client'),assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const once=(s,name)=>new Promise((ok,no)=>{
 const t=setTimeout(()=>no(new Error('Missing '+name)),7000);
 s.once(name,v=>{clearTimeout(t);ok(v)});
});
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const url='http://127.0.0.1:'+server.address().port;
 const join=username=>client(url,{transports:['websocket'],auth:{username,map:15,mode:'public'}});
 const a=join('A'),b=join('B');
 try{
  await Promise.all([once(a,'connect'),once(b,'connect')]);
  const pose={carModel:'supra',paintColor:'#eeee00',position:[-814,0,-2627.59],quaternion:[0,0,0,1],speed:0,wheelSteer:0};
  const snap=once(a,'snapshot');a.emit('pose',pose);b.emit('pose',pose);
  await snap;await wait(65);
  assert.equal((await once(b,'snapshot')).players.length,2);
  const start=async()=>{
   const pair=Promise.all([once(a,'startDrag'),once(b,'startDrag')]);
   a.emit('stage');b.emit('stage');
   const [aa,bb]=await pair;assert.equal(aa.green,bb.green);assert.notEqual(aa.lane,bb.lane);
   return aa;
  };
  const first=await start();let result=once(b,'verdict');a.emit('jump',first.id);assert.equal((await result).winner,b.id);
  const {green,id}=await start();await wait(green-Date.now()+2900);
  result=once(a,'verdict');
  for(const c of [b,a]){
    c.emit('pose',{...pose,position:[c===a?-814:-806,0,-3033]});
    c.emit('result',{id,top:400,hundred:1.3,time:2.6,reaction:c===a?.1:.2});
  }
  assert.equal((await result).winner,a.id);console.log('PASS 20Hz multiplayer, false start and shared finish');
 }finally{a.disconnect();b.disconnect();io.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
