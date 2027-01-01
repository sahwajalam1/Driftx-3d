const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const source=fs.readFileSync('assets.js','utf8');
const code=source.slice(source.indexOf('async function novaraAssetBytes('),source.indexOf('async function decodeDX('));
const manifest=JSON.parse(fs.readFileSync('models/NovaraCity.parts.json'));
const endpoint='./models/NovaraCity.glb';
const load=new Function('fetch','return (async()=>{'+code+';return novaraAssetBytes})()');
const copy=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
function fetcher(mode){return async url=>{
 if(url.endsWith('.parts.json'))return mode==='fallback'?{ok:false}:{ok:true,json:async()=>manifest};
 if(url===endpoint&&mode==='fallback'){const b=Buffer.concat(manifest.parts.map(p=>fs.readFileSync('models/'+p.file)));return {ok:true,arrayBuffer:async()=>copy(b)}}
 const part=manifest.parts.find(p=>url.endsWith(p.file));
 if(!part||mode==='missing'&&part===manifest.parts[1])return {ok:false};
 let b=fs.readFileSync('models/'+part.file);
 if(mode==='truncated'&&part===manifest.parts[1])b=b.slice(0,-1);
 if(mode==='corrupt'&&part===manifest.parts[1])b[16]^=1;
 return {ok:true,arrayBuffer:async()=>copy(b)};
}}
(async()=>{
 const fn=await load(fetcher('ok')),progress=[];
 const bytes=await fn(endpoint,p=>progress.push(p.loaded));
 assert.equal(crypto.createHash('sha256').update(Buffer.from(bytes)).digest('hex'),manifest.sha256);
 assert.equal(progress.at(-1),manifest.bytes);assert(progress.every((x,i)=>i===0||x>progress[i-1]));
 for(const [mode,pattern] of [['missing',/Missing/],['truncated',/Truncated/],['corrupt',/integrity mismatch/]])await assert.rejects((await load(fetcher(mode)))(endpoint),pattern);
 assert.equal(crypto.createHash('sha256').update(Buffer.from(await (await load(fetcher('fallback')))(endpoint))).digest('hex'),manifest.sha256);
 console.log('PASS browser asset joining, SHA-256, progress, missing/truncated/corrupt blocks and original GLB fallback');
})().catch(e=>{console.error(e);process.exitCode=1});
