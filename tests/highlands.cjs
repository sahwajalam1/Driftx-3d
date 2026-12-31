'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync('game.template.html','utf8');
const init=source.slice(source.indexOf('  const MAPS = '),source.indexOf('  const mapIndex=Number(data.map);'));
for(const map of [0,12,14,15,16,'16']){
 const localStorage={dxPlay:JSON.stringify({map,mode:2,coins:912,maha18:1})};
 const {data,MAPS}=eval(init+';({data,MAPS})');
 assert.equal(MAPS.length,16);
 assert.equal(MAPS[15].name,'Tokyo');
 assert.equal(data.map,Number(map)===16?15:map);
 assert.equal(data.coins,912);
 assert.equal(data.mode,Number(map)===16?0:2);
 assert.deepEqual(JSON.parse(localStorage.dxPlay).map,data.map);
}
assert(!/Fuji Highlands|highlandRadar|buildHighlands/.test(fs.readFileSync('index.html','utf8')));
console.log('PASS retired map migration and existing map selections');
