'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
global.window=global;require('../vendor.min.js');
const T=THREE,pi=Math.PI;
const source=fs.readFileSync('player.js','utf8');
const code=source.slice(source.indexOf('function buildWheels('),source.indexOf('function applyPaint('));
const models=['bmw_m4','toyota_supra','koenigsegg_jesko'];
const mapData=JSON.parse(fs.readFileSync('maps/NovaraCity.json'));
const mapSource=fs.readFileSync('eldoriya.js','utf8');
const map=eval(mapSource.slice(0,mapSource.indexOf('function v5Surface('))+';({v5Prepare,v5Height,v5Road})');map.v5Prepare(mapData);
const {sin,cos,abs,min,max}=Math,M={v5:true},ridge=false,hasDistrict=false;
const deckSource=fs.readFileSync('decks.js','utf8');
const tiltToRoad=eval(deckSource.slice(deckSource.indexOf('function slope('),deckSource.indexOf('function atStreetExit('))+';slope;');
let axles=[],car=new T.Group(),playing=true,impact={righting:false},dxMotor={wheelbase:2.75},ground=(x,z)=>0;
const surfaceY=(...args)=>ground(...args),tickLights=()=>{};
const W=eval(code+';({buildWheels,rollCar,wheelContactOffset,wheelSteerAngle,vehicleWheelbase})');
const near=(a,b,eps=1e-5)=>assert(Math.abs(a-b)<eps,a+' vs '+b);
let count=0;const report=[];
function check(name,f){f();count++;report.push({name,status:'PASS'})}
async function loadDecoder(){
 const factory=require('../draco/draco_wasm_wrapper.js');
 const m=await factory({wasmBinary:fs.readFileSync('draco/draco_decoder.wasm')});
 return {preload(){return this},decodeDracoFile(buffer,done,ids,types,cs,fail){
  try{
   const decoder=new m.Decoder(),db=new m.DecoderBuffer(),mesh=new m.Mesh();
   db.Init(new Int8Array(buffer),buffer.byteLength);
   const status=decoder.DecodeBufferToMesh(db,mesh);assert(status.ok(),status.error_msg());
   const g=new T.BufferGeometry(),tri=new m.DracoInt32Array(),idx=new Uint32Array(mesh.num_faces()*3);
   for(let i=0;i<mesh.num_faces();i++){decoder.GetFaceFromMesh(mesh,i,tri);for(let k=0;k<3;k++)idx[i*3+k]=tri.GetValue(k)}
   g.setIndex(new T.BufferAttribute(idx,1));m.destroy(tri);
   for(const [name,id] of Object.entries(ids)){
    const a=decoder.GetAttributeByUniqueId(mesh,id),n=a.num_components(),val=new m.DracoFloat32Array();
    decoder.GetAttributeFloatForAllPoints(mesh,a,val);
    const data=new Float32Array(mesh.num_points()*n);
    for(let i=0;i<data.length;i++)data[i]=val.GetValue(i);
    g.setAttribute(name,new T.BufferAttribute(data,n));m.destroy(val);
   }
   m.destroy(mesh);m.destroy(db);m.destroy(decoder);
   done(g);return Promise.resolve(g);
  }catch(e){fail?.(e);return Promise.reject(e)}
 }};
}
function geometryOnlyGLB(path){
 const bytes=fs.readFileSync(path),len=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+len));
 // Only in-memory texture removal for headless geometry decoding. Source GLBs unchanged.
 json.materials=json.materials.map(m=>({name:m.name||''}));delete json.images;delete json.textures;delete json.samplers;
 json.extensionsUsed=(json.extensionsUsed||[]).filter(x=>x==='KHR_draco_mesh_compression');
 json.extensionsRequired=(json.extensionsRequired||[]).filter(x=>x==='KHR_draco_mesh_compression');
 let text=Buffer.from(JSON.stringify(json));text=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)]);
 const bin=bytes.subarray(20+len),out=Buffer.alloc(20+text.length+bin.length);
 bytes.copy(out,0,0,12);out.writeUInt32LE(out.length,8);out.writeUInt32LE(text.length,12);out.writeUInt32LE(0x4e4f534a,16);text.copy(out,20);bin.copy(out,20+text.length);
 return out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength);
}
(async()=>{
 const draco=await loadDecoder();
 for(const name of models){
  const g=await new GLTFLoader().setDRACOLoader(draco).parseAsync(geometryOnlyGLB('models/'+name+'.glb'),'');
  const frame=new T.Group();frame.add(g.scene);frame.rotation.y=pi;
  const bounds=new T.Box3().setFromObject(frame,true),ratio=4.82/bounds.getSize(new T.Vector3()).z,center=bounds.getCenter(new T.Vector3());
  frame.scale.setScalar(ratio);frame.position.set(-center.x*ratio,-bounds.min.y*ratio,-center.z*ratio);
  car=new T.Group();car.add(frame);car.updateMatrixWorld(true);axles=[];
  const meshes=[];
  g.scene.traverse(obj=>{
   if(!obj.isMesh)return;
   const nm=obj.material.name,tyre=/tyre|tire/i.test(nm);
   let named;
   if(name==='bmw_m4')named=/wheel|tyre|tire|rim(?:[._ -]|$)/i.test(obj.name+' '+nm)&&!/steering|arch|well|spare|caliper/i.test(obj.name+' '+nm);
   else named=name==='koenigsegg_jesko'?/LOD_A_(WHEEL|ROTOR|TYRE)_/i.test(obj.name):/^Plane0(16|18|20|74)_/i.test(obj.name);
   if(tyre||named||name==='bmw_m4'&&/^(main|metalblack|disk[._]001|Material[._]001)$/i.test(nm))meshes.push({mesh:obj,tyre,named});
  });
  W.buildWheels(meshes);
  check(name+' four original wheel meshes',()=>{assert.equal(axles.length,4);assert(axles.every(a=>a?.radius&&a.radius>=.22&&a.radius<=.55&&a.spin.children.length))});
  check(name+' actual front/rear wheelbase',()=>assert(W.vehicleWheelbase()>2.1&&W.vehicleWheelbase()<=3.3));
  const info=axles.map(a=>({radius:+a.radius.toFixed(4),bottom:+(a.restY-a.radius).toFixed(4),center:a.steer.position.toArray().map(x=>+x.toFixed(4))}));
  console.log(name,JSON.stringify(info));report.push({car:name,geometry:info});
  for(const [label,slopeX,slopeZ] of [['flat',0,0],['left bank',.075,0],['right bank',-.075,0],['uphill',0,.08],['downhill',0,-.08]]){
   ground=(x,z)=>slopeX*x+slopeZ*z;car.position.set(0,.012,0);car.rotation.set(Math.atan(-slopeZ),0,Math.atan(slopeX),'YXZ');car.updateMatrix();
   for(const [speed,angle] of [[0,0],[3,.4],[12,-.2],[35,.027]]){
    check(name+' '+label+' '+speed+'m/s tyre contact',()=>{
     W.rollCar(0,false,null);for(let i=0;i<30;i++)W.rollCar(angle/.32,false,speed/60,1/60);
     for(const a of axles){
      const e=car.matrix.elements,p=a.steer.position,wx=e[0]*p.x+e[4]*p.y+e[8]*p.z+e[12],wy=e[1]*p.x+e[5]*p.y+e[9]*p.z+e[13],wz=e[2]*p.x+e[6]*p.y+e[10]*p.z+e[14];
      const bottom=wy-a.radius*Math.sqrt(Math.max(0,1-e[1]*e[1]));
      assert(Math.abs(bottom-ground(wx,wz))<.035,'wheel floats or sinks '+(bottom-ground(wx,wz)));
      assert(Math.abs(p.y-a.restY)<=.181);
      assert(Number.isFinite(a.spin.rotation.x));
     }
     if(angle>0)assert(axles[0].steer.rotation.y>axles[2].steer.rotation.y&&axles[2].steer.rotation.y>0);
     if(angle<0)assert(axles[2].steer.rotation.y<axles[0].steer.rotation.y&&axles[0].steer.rotation.y<0);
     near(axles[1].steer.rotation.y,0);near(axles[3].steer.rotation.y,0);
    });
   }
  }
  ground=(x,z,h,r)=>map.v5Height(x,z,h,r);
  for(const [spawn,[x,h,z,yaw]] of Object.entries(mapData.spawns)){
   check(name+' '+spawn+' actual map road wheel contact',()=>{
    const road=map.v5Road(x,z,h,3);assert(road);
    car.position.set(x,road.y,z);car.rotation.set(0,yaw,0,'YXZ');tiltToRoad(car,yaw);
    W.rollCar(0,false,null);for(let i=0;i<30;i++)W.rollCar(0,false,0,1/60);
    for(const a of axles){
     const e=car.matrix.elements,p=a.steer.position,wx=e[0]*p.x+e[4]*p.y+e[8]*p.z+e[12],wy=e[1]*p.x+e[5]*p.y+e[9]*p.z+e[13],wz=e[2]*p.x+e[6]*p.y+e[10]*p.z+e[14];
     const bottom=wy-a.radius*Math.sqrt(Math.max(0,1-e[1]*e[1]));
     assert(Math.abs(bottom-ground(wx,wz,bottom,.8))<.065,'wheel contact gap '+(bottom-ground(wx,wz,bottom,.8)));
    }
   });
  }
  ground=()=>0;car.rotation.set(0,0,0);car.position.set(0,.012,0);
  for(const speed of [-5,0,5,25,50]){
   check(name+' wheel roll radius '+speed+'m/s',()=>{
    W.rollCar(0,false,null);W.rollCar(0,false,speed/60,1/60);
    for(const a of axles)near(a.spin.rotation.x,-speed/60/a.radius);
   });
  }
  check(name+' handbrake rear tyre skid',()=>{W.rollCar(0,false,null);W.rollCar(0,true,1,1/60,{handbrake:true});near(axles[0].spin.rotation.x*axles[0].radius,-1);near(axles[1].spin.rotation.x*axles[1].radius,-.18)});
  check(name+' steering only never spins wheels',()=>{W.rollCar(0,false,null);W.rollCar(.5,false,0,1);for(const a of axles)near(a.spin.rotation.x,0);assert(axles[0].steer.rotation.y>0)});
 }
 console.log('Original GLB wheel geometry, contact and roll: '+count+'/'+count+' passed');
 if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({passed:count,total:count,results:report},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
