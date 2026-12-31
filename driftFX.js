/* Tyre smoke, continuous rubber marks and exhaust. Registered once by build.py. */
DXGfx.use(api=>{
  const {T,world,car,red,white,fx,ground}=api.ctx;
  const redBase=red.color.clone(),whiteBase=white.color.clone();
  const MAX=window.DXMobile.isMobile?120:250, SEG=250;
  const rnd=a=>(Math.random()-.5)*a;
  const height=(x,z,y)=>ground?.(x,z,y,1.2)??y??0;
  const dynamic=(g,name,a,n,instanced=false)=>{
    const Type=instanced?T.InstancedBufferAttribute:T.BufferAttribute;
    const attr=new Type(a,n).setUsage(T.DynamicDrawUsage);
    g.setAttribute(name,attr);return attr;
  };
  // One instanced draw, with camera-facing quads rotated in view space.
  const geometry=new T.PlaneGeometry(1,1);
  const centers=new Float32Array(3*MAX),data=new Float32Array(4*MAX);
  const origin=dynamic(geometry,'puffCenter',centers,3,true);
  const style=dynamic(geometry,'puffStyle',data,4,true);
  const vel=new Float32Array(MAX*3),age=new Float32Array(MAX),life=new Float32Array(MAX);
  const clouds=new T.InstancedMesh(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 puffCenter;
      attribute vec4 puffStyle;
      varying vec2 localUV;
      varying float alpha,kind;
      void main(){
        vec4 p=modelViewMatrix*vec4(puffCenter,1.);
        float s=sin(puffStyle.z),c=cos(puffStyle.z);
        vec2 q=position.xy*puffStyle.x;
        kind=puffStyle.w;
        if(kind>1.5)q.x*=.42;
        p.xy+=mat2(c,s,-s,c)*q;
        localUV=uv-.5;
        alpha=puffStyle.y*smoothstep(.35,1.6,-p.z);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 localUV;
      varying float alpha,kind;
      void main(){
        vec2 p=localUV;
        float r=dot(p,p);
        float edge=1.-smoothstep(.115,.25,r);
        float density=exp(-10.*r);
        vec2 q=p-vec2(.145,.08);
        if(kind<1.5)density=.75*density+.25*exp(-32.*dot(q,q));
        float opacity=alpha*density*edge;
        if(opacity<.004)discard;
        vec3 tint=kind>1.5?vec3(.94,.98,1.):kind>.5?vec3(.58,.34,.16):vec3(.78,.81,.84);
        gl_FragColor=vec4(tint,opacity);
        #include <colorspace_fragment>
      }`
  }),MAX);
  clouds.count=0;clouds.name='Tyre haze';clouds.frustumCulled=false;
  clouds.castShadow=clouds.receiveShadow=false;clouds.renderOrder=2;world.add(clouds);
  let next=0,owed=0,liveCount=0;
  function puff(x,z,y,h,v,lag,kind){
    const i=next,j=3*i,k=4*i;
    next=(i+1)%MAX;clouds.count=Math.min(clouds.count+1,MAX);
    const sn=Math.sin(h),cs=Math.cos(h),snow=kind===2;
    centers[j]=x+sn*lag+rnd(.07);centers[j+1]=y+.105;centers[j+2]=z+cs*lag+rnd(.07);
    const wake=v*(snow?.13:.024);
    vel[j]=rnd(snow?3.1:1)+sn*wake;
    vel[j+1]=snow?1.55+Math.random()*2.25:.45+Math.random()*.7;
    vel[j+2]=rnd(snow?3.1:1)+cs*wake;
    age[i]=0;life[i]=snow?.34+Math.random()*.22:.84+Math.random()*.54;
    data[k+2]=rnd(6.28);data[k+3]=kind;
  }
  window.dxPeerSmoke=(obj,speed)=>{
    if(!fx().smoke)return;
    const {x,y,z}=obj.position,q=obj.quaternion;
    const h=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y));
    for(let side=-.86;side<=.86;side+=1.72)
      puff(x+1.4*Math.sin(h)+side*Math.cos(h),z+1.4*Math.cos(h)-side*Math.sin(h),y,h,speed,0,0);
  };
  function advance(dt){
    const drag=Math.exp(-dt*1.55);
    let alive=0;
    for(let i=0;i<clouds.count;i++){
      const j=i*3,k=i*4;
      if((age[i]+=dt)>=life[i]){data[k+1]=0;data[k]=0;continue}
      alive++;
      const t=age[i]/life[i],kind=data[k+3],snow=kind===2;
      for(let a=j;a<j+3;a++){centers[a]+=vel[a]*dt;vel[a]*=drag}
      if(snow)vel[j+1]-=dt*9.81;
      data[k]=snow?.09+t*.14:.42+Math.sqrt(t)*(kind===1?1.85:2.28);
      data[k+1]=(snow?.93:kind===1?.48:.60)*(1-t*t*(3-2*t));
      data[k+2]+=dt*(i%2?.63:-.51);
    }
    liveCount=alive;
    if(!alive)next=clouds.count=0;
    else origin.needsUpdate=style.needsUpdate=true;
  }

  // Six vertices per segment. Only new segments touch the CPU buffer.
  const g=new T.BufferGeometry(),xyz=new Float32Array(SEG*18),born=new Float32Array(SEG*6);
  const positions=dynamic(g,'position',xyz,3),birth=dynamic(g,'born',born,1);
  const clock={value:0};
  const marks=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1,
    vertexShader:`attribute float born;uniform float clock;varying float opacity;
      void main(){opacity=.78*(1.-smoothstep(5.,9.,clock-born));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float opacity;void main(){
      if(opacity<.002)discard;
      gl_FragColor=vec4(.006,.007,.009,opacity);
      #include <colorspace_fragment>
    }`
  }));
  marks.name='Rubber';marks.frustumCulled=false;marks.castShadow=marks.receiveShadow=false;
  g.setDrawRange(0,0);world.add(marks);
  const last=new Float32Array(6),linked=new Uint8Array(2);
  let seg=0,used=0,lastTime=-10;
  function mark(w,x,y,z){
    const j=3*w,dx=x-last[j],dz=z-last[j+2],len=Math.hypot(dx,dz);
    if(linked[w]&&len<.36)return;
    if(linked[w]&&len<4&&Math.abs(y-last[j+1])<1){
      const ox=-dz*.126/len,oz=dx*.126/len;
      for(let i=0;i<6;i++){
        const old=i===0||i===1||i===4,sign=i===0||i===2||i===3?-1:1,k=seg*18+i*3;
        xyz[k]=(old?last[j]:x)+sign*ox;
        xyz[k+1]=(old?last[j+1]:y)+.018;
        xyz[k+2]=(old?last[j+2]:z)+sign*oz;
        born[seg*6+i]=clock.value;
      }
      seg=(seg+1)%SEG;used=Math.min(SEG,used+1);lastTime=clock.value;
      g.setDrawRange(0,used*6);positions.needsUpdate=birth.needsUpdate=true;
    }
    linked[w]=1;last[j]=x;last[j+1]=y;last[j+2]=z;
  }
  function tyres(dt,s){
    clock.value+=dt;
    if(used&&clock.value-lastTime>9){seg=used=0;g.setDrawRange(0,0)}
    const speed=Math.abs(s.v),slip=Math.abs(s.slip??(s.drift?.35:0));
    const kind=s.frozenZone||api.ctx.winter?2:s.tyreSurface||0;
    const slide=!s.hit&&(s.burnout||speed>7&&(s.drift||slip>.21));
    if(!slide||kind)linked.fill(0);
    const enabled=fx().smoke;
    if(!enabled)liveCount=clouds.count=next=0;
    const emit=enabled&&(kind?speed>4||s.burnout:slide);
    const force=Math.min(1,speed/43)*Math.min(1,.25+slip*1.4);
    const rate=s.burnout?57:kind===2?32+Math.min(speed,55):kind?9+Math.min(24,speed*.58):9+force*34;
    owed=emit?Math.min(4,owed+rate*dt):0;
    const count=Math.floor(owed);owed-=count;
    if(count||(!kind&&slide)){
      const c=Math.cos(s.yaw),n=Math.sin(s.yaw);
      for(let w=0;w<2;w++){
        const wheel=car.userData.rearContacts?.[w],l=wheel?.x??(w?.98:-.98),b=wheel?.z??1.42;
        const x=s.x+l*c+b*n,z=s.z-l*n+b*c,y=height(x,z,s.elevation);
        if(!kind&&slide)mark(w,x,y,z);
        for(let j=0;j<count;j++)puff(x,z,y,s.heading??s.yaw,s.v,j*s.v/rate,kind);
      }
    }
    if(clouds.count)advance(dt);
  }
  // Sparks: short bright streaks.
  const SP = 36,
    spark = new Float32Array(SP * 6),
    sv = new Float32Array(SP * 3),
    sa = new Float32Array(SP).fill(9),
    sparkGeo = new T.BufferGeometry(),
    sparkPos = dynamic(sparkGeo, "position", spark, 3);
  const sparkMat = new T.LineBasicMaterial();
  sparkMat.color.set(0xffb347).multiplyScalar(4);
  const sparks = new T.LineSegments(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  sparks.castShadow=sparks.receiveShadow=false;
  world.add(sparks);
  let si = 0;

  let flames = [],
    burn = 0,
    hadGas = false,previousGear=0,previousRPM=0,lockout=0;

  let hadBoost=false,sparkLife=0;
  function clear(){
    next=liveCount=clouds.count=owed=seg=used=clock.value=burn=previousGear=previousRPM=lockout=sparkLife=0;
    hadBoost=hadGas=sparks.visible=false;linked.fill(0);sa.fill(9);
    g.setDrawRange(0,0);
    for(const flame of flames)flame.visible=false;
  }
  return {
    quality(){next=liveCount=clouds.count=owed=0},
    reset:clear,
    carBuilt() {
      flames = [];
      car.traverse((o) => o.userData.flame && flames.push(o));
    },
    garage() {
      red.color.copy(redBase);
      white.color.copy(whiteBase);
      flames.forEach((f) => (f.visible = false));
    },
    update(dt, s) {
      red.color.copy(redBase).multiplyScalar(s.brake ? 4 : 1.25);
      white.color.copy(whiteBase).multiplyScalar(1.8);

      // Pulse once per shift or lift. No sustained flame while holding NOS.
      const engine=s.engine;
      if(s.boost&&!hadBoost)burn=.15;
      hadBoost=!!s.boost;
      lockout=Math.max(0,lockout-dt);
      if(engine){
        const shift=previousGear>0&&engine.gear>0&&engine.gear!==previousGear&&Math.max(previousRPM,engine.rpm)>=5000;
        const lift=hadGas&&!s.gas&&previousRPM>=4500;
        if((shift||lift)&&!lockout){burn=.15;lockout=.2}
        previousGear=engine.gear;previousRPM=engine.rpm;hadGas=s.gas;
      }
      const intensity=Math.sqrt(burn/.15);
      for(const f of flames){
        f.visible=burn>0;
        if(f.visible)f.scale.set(intensity,intensity,intensity*(.96+.12*Math.sin(110*burn)));
      }
      burn=Math.max(0,burn-dt);
      tyres(dt,s);
      if (s.hit) {
        const a = Math.atan2(s.z, s.x),
          cx = s.x + Math.cos(a) * s.hit,
          cz = s.z + Math.sin(a) * s.hit;
        for (let k = 0; k < 36; k++) {
          const i = si;
          si = (si + 1) % SP;
          sa[i] = 0;
          sv[3*i]=rnd(12)-Math.cos(a)*s.hit*4;
          sv[3*i+1]=1+Math.random()*6;
          sv[3*i+2]=rnd(12)-Math.sin(a)*s.hit*4;
          spark[6*i]=spark[6*i+3]=cx;
          spark[6*i+1]=spark[6*i+4]=s.elevation+.45;
          spark[6*i+2]=spark[6*i+5]=cz;
          sparkLife=.56;
        }
      }
      sparks.visible=sparkLife>0;
      if(!sparks.visible)return;
      sparkLife-=dt;
      sparkGeo.setDrawRange(0,2*Math.min(SP,MAX-liveCount));
      for (let i = 0; i < SP; i++) {
        if (sa[i] > 0.55) {
          spark.fill(0, i * 6, i * 6 + 6);
          continue;
        }
        sa[i] += dt;
        sv[i * 3 + 1] -= 18 * dt;
        for (let k = 0; k < 3; k++) {
          spark[i * 6 + k] += sv[i * 3 + k] * dt;
          spark[i * 6 + 3 + k] = spark[i * 6 + k] - sv[i * 3 + k] * 0.03;
        }
      }
      sparkPos.needsUpdate = true;
    },
  };
});
