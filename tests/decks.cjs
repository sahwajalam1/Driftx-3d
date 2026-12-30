global.window=global;
require('../vendor.min.js');
const assert=require('assert'),T=THREE,{abs,max,min,sin,cos}=Math;
let x=0,z=-500,yaw=0,v=45,ridge=false,hasDistrict=true,hits=0;
const impact={},state={elevation:0},challenge={collide(){hits++}};
const boxAt=(...p)=>p,resolveContact=()=>hits++;
eval(require('fs').readFileSync('decks.js','utf8')+`
function mesh(verts,road=true){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  indexStreet(new T.Mesh(geo),road);
}
function strip(a,b,h,k){
  mesh([-4,h,a,4,h,a,-4,k,b,4,h,a,4,k,b,-4,k,b]);
}
strip(-500,-550,0,10);
strip(-550,-560,10,10);
strip(-561,-570,10,10);
strip(-526,-585,0,0);
for(let i=0;i<=140;i++){
  z=-500-i*.5;followDeck();
  assert(abs(state.elevation-min(i*.1,10))<.001);
  if(i===50){
    const car=new T.Group();car.position.set(0,5,z);slope(car,0);
    assert(abs(car.rotation.x-Math.atan(.2))<.001);
  }
}
assert.equal(deckRay(0,-555,0),0);
assert.equal(deckRay(0,-555,10),10);
assert.equal(hits,0);
z=-572;followDeck();assert.equal(z,-570);assert(v<0&&hits===1);
mesh([-2,10,-570,2,10,-570,2,13,-570],false);
state.elevation=0;cityWalls();assert.equal(hits,1);
state.elevation=10;cityWalls();assert.equal(hits,2);
console.log('PASS ramp ascent, pitch, stacked roads, deck gap, edge recovery, height-filtered walls');
`);
