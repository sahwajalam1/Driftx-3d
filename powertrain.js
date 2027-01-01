// Game tuning. Gears indicate shift speeds in km/h. Jesko values are estimates.
const drivetrains={
 bmw:{wheelbase:2.86,top:290,sprint:3.5,grip:1.08,turn:.97,brakes:11.9,limit:7200,cyl:6,voice:[.8,1,.71],tone:1,gears:[58,93,139,181,225,259,281,290]},
 supra:{wheelbase:2.47,top:250,sprint:4.3,grip:.88,turn:1.13,brakes:11,limit:6800,cyl:6,voice:[1.32,.76,.46],tone:.7,gears:[55,87,131,163,202,226,241,250]},
 jesko:{wheelbase:2.70,top:410,sprint:2.8,grip:1.23,turn:1.03,brakes:13.6,limit:8500,cyl:8,voice:[1.15,.93,1.45],tone:1.43,gears:[89,142,195,249,299,339,370,394,410]}
};
function engineCurve(p,v,throttle=0,slide=false){
 const speed=Math.abs(v)*3.6;
 let i=0;
 while(i<p.gears.length-1&&speed>p.gears[i])i++;
 const lo=p.gears[i-1]||0,hi=p.gears[i],idle=i?p.limit*Math.max(.61,lo/hi):870;
 return {gear:i+1,rpm:Math.round(Math.min(p.limit,idle+(p.limit-idle)*(speed-lo)/(hi-lo)+throttle*(slide?740:130)))};
}
// Short torque dip through each shift, power-limited acceleration above 100 km/h.
function thrust(p,v){
 const k=Math.max(0,v*3.6);
 const dip=p.gears.some(g=>k>g-1.25&&k<g+1.25)&&k<p.top-3;
 return (100/3.6/p.sprint)*(p.cyl===8?1.004:1.013)*(dip?.8:1)*
   Math.min(1,100/Math.max(1,k))*(1-.81*Math.pow(Math.max(0,k-100)/(p.top-100),2));
}
