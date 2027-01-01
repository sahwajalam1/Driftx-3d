const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('game.template.html','utf8');
const start=source.indexOf('window.DXPlay = (() => {'),end=source.indexOf('</script>',start);
const script=source.slice(start,end);
function launch(save){
 const context={window:{},localStorage:{dxPlay:JSON.stringify(save)},location:{reload(){context.reloaded=true;}}};
 vm.runInNewContext(script,context);return context;
}
for(const raw of [undefined, null, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 999, '14', 'bad']){
 const save={map:raw,maha18:1,coins:999,owned:['bmw','supra'],records:{key:5},mode:3,tilt:true,manualSteeringV2:1};
 const ctx=launch(save),p=ctx.window.DXPlay;
 const expected=[14,15,16].includes(Number(raw))?Number(raw):16;
 assert.equal(p.mapIndex,expected);
 assert.deepEqual(Array.from(p.MAP_IDS),[15,14,16]);
 assert.deepEqual(Object.keys(p.MAPS),['14','15','16']);
 assert.deepEqual(Array.from(p.MAPS.filter(Boolean),x=>x.name),['Hongcity','Tokyo','NovaraCity']);
 assert.equal(p.data.coins,save.coins);assert.equal(JSON.stringify(p.data.owned),JSON.stringify(save.owned));assert.equal(p.data.records.key,5);assert.equal(p.data.tilt,true);
 assert.equal(p.data.mode,expected===16?0:save.mode);
 p.cycleMap();assert(ctx.reloaded);assert.equal(p.data.map,({15:14,14:16,16:15})[expected]);assert.equal(p.data.mode,0);
}
const old=launch({map:15,mode:3,coins:500,tilt:true}).window.DXPlay;
assert.equal(old.mapIndex,15);assert.equal(old.data.mode,0);assert.equal(old.data.tilt,false);
assert(source.includes('const order=maps?P.MAP_IDS:'));
assert(source.includes('if(!P.MAP_IDS.includes(i))return;'));
console.log('PASS exactly 3 configured worlds, stale-save migration, preserved save data, safe map cycling and selection');
