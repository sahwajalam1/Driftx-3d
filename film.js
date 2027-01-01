// One linear HDR chain, including the showroom and the still-photo camera.
DXGfx.use(api=>{
  const {T,renderer,scene,camera,car,fx}=api.ctx;
  if(window.DXMobile.isMobile){
    renderer.shadowMap.enabled=false;
    return {quality(){},render(){renderer.setRenderTarget(null);renderer.render(scene,camera)}};
  }
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const target=new T.WebGLRenderTarget(2,2,{type:hdr?T.HalfFloatType:T.UnsignedByteType});
  const composer=new EffectComposer(renderer,target);
  composer.setPixelRatio(1);
  const base=new RenderPass(scene,camera),eldoriya=!!api.ctx.map?.v5;
  const ao=new SSAOPass(scene,camera,2,2,12);
  ao.kernelRadius=eldoriya?.95:.56;ao.minDistance=.001;ao.maxDistance=.043;
  ao.ssaoMaterial.fragmentShader=ao.ssaoMaterial.fragmentShader.replace('1.0 - occlusion','1.0 - .72 * occlusion');
  const bloom=new UnrealBloomPass(new T.Vector2(2,2),eldoriya?.27:.35,.4,eldoriya?1.12:1.0);
  // Opaque roads and lamp lenses tag their HDR pixels in the spare alpha channel.
  const hp=bloom.materialHighPassFilter;
  if(!eldoriya)hp.fragmentShader=hp.fragmentShader.replace('float v = dot( texel.xyz, luma );',
    'float v = abs(texel.a-.42)<.075 ? max(dot(texel.rgb,luma),texel.r*.62) : 0.;');
  const lens=new BokehPass(scene,camera,{focus:8,aperture:.0016,maxblur:.009});
  lens.materialBokeh.fragmentShader=lens.materialBokeh.fragmentShader.replace('( focus + viewZ )','min(0.,focus+viewZ+2.55)');
  // Cutout planes must not write solid rectangles into the depth passes.
  for(const pass of [ao,lens]){
    const original=pass.render.bind(pass);
    const hidden=[];
    pass.render=(...args)=>{
      scene.traverseVisible(o=>{
        if(o.material&&(o.material.transparent||o.material.alphaTest>0||o.isPoints||o.isLine)){
          hidden.push(o);o.visible=false;
        }
      });
      const shadows=renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate=false;
      try{original(...args)}finally{
        renderer.shadowMap.autoUpdate=shadows;
        for(const o of hidden)o.visible=true;
        hidden.length=0;
      }
    };
  }
  const grade=new ShaderPass({
    uniforms:{tDiffuse:{value:null},exposure:{value:1},warm:{value:0},rush:{value:0},smear:{value:0},clock:{value:0},texel:{value:new T.Vector2()}},
    vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 texel; uniform float exposure,warm,rush,smear,clock;
    varying vec2 tex;
    void main(){
      vec2 d=tex-.5;
      float vignette=smoothstep(.035,.49,dot(d,d));
      vec3 c=texture2D(tDiffuse,tex).rgb;
      vec3 west=texture2D(tDiffuse,tex-vec2(texel.x,0.)).rgb,east=texture2D(tDiffuse,tex+vec2(texel.x,0.)).rgb;
      vec3 north=texture2D(tDiffuse,tex-vec2(0.,texel.y)).rgb,south=texture2D(tDiffuse,tex+vec2(0.,texel.y)).rgb;
      vec3 avg=(west+east+north+south)*.25;
      float contrast=length(c-avg);
      c=mix(c,avg,.49*smoothstep(.05,.41,contrast));
      if(rush>.01 && vignette>.01){
        vec2 stepUV=d*rush*vignette*smear*.013;
        for(int i=1;i<=3;i++)c+=texture2D(tDiffuse,tex-stepUV*float(i)).rgb;
        c*=.25;
        float sector=atan(d.y,d.x)*117.;
        float ray=fract(sin(floor(sector)*21.)*5522.);
        c+=vec3(.09,.13,.18)*smoothstep(.77,1.,ray)*(1.-smoothstep(.025,.32,fract(sector)))*
          rush*vignette*(.5+.5*sin(length(d)*41.-clock*17.+ray*444.));
      }
      float l=dot(c,vec3(.2126,.7152,.0722));
      c*=mix(vec3(.89,.98,1.09),vec3(1.08,1.015,.925),smoothstep(.015,.65,l));
      c*=vec3(1.+warm*.09,1.,1.-warm*.09);
      c=pow(max(c,vec3(0.)),vec3(1.025))*exposure*(1.-.34*vignette);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const smaa=eldoriya&&hdr&&typeof Image!=="undefined"?new SMAAPass(2,2):null;
  for(const pass of [base,ao,bloom,lens,smaa,grade].filter(Boolean))composer.addPass(pass);
  const size=new T.Vector2();
  let lastW=0,lastH=0,mode=-1;
  function resize(){
    renderer.getDrawingBufferSize(size);
    const w=Math.max(1,size.x),h=Math.max(1,size.y);
    if(w===lastW&&h===lastH&&mode===api.tier)return;
    lastW=w;lastH=h;mode=api.tier;
    const samples=mode>=2?Math.min(4,renderer.capabilities.maxSamples):0;
    for(const rt of [composer.renderTarget1,composer.renderTarget2]){
      if(rt.samples!==samples){rt.dispose();rt.samples=samples}
    }
    if(mode===0&&window.DXMobile?.touch)return;
    composer.setSize(w,h);
    const k=mode<2?.55:.85;
    ao.setSize(Math.ceil(w*k),Math.ceil(h*k));
    bloom.setSize(Math.ceil(w*.6),Math.ceil(h*.6));
  }
  return {quality:resize,render(dt,state,look){
    resize();
    if(api.tier===0&&window.DXMobile?.touch){
      renderer.setRenderTarget(null);renderer.render(scene,camera);return;
    }
    const settings=fx(),still=!!look;
    ao.enabled=hdr&&api.tier>0;
    bloom.enabled=hdr&&settings.bloom;if(smaa)smaa.enabled=api.tier>=2;
    lens.enabled=still&&hdr;
    const a=ao.ssaoMaterial.uniforms;
    a.cameraProjectionMatrix.value.copy(camera.projectionMatrix);
    a.cameraInverseProjectionMatrix.value.copy(camera.projectionMatrixInverse);
    a.cameraNear.value=camera.near;a.cameraFar.value=camera.far;
    lens.uniforms.focus.value=camera.position.distanceTo(car.position);
    lens.uniforms.aperture.value=.0011+(look?.dof??.25)*.002;
    const u=grade.uniforms;
    u.texel.value.set(.76/lastW,.76/lastH);
    u.clock.value+=dt;u.exposure.value=look?.expo??1;
    u.warm.value=look?.lut?[0,1,-1,.4][look.lut]||0:1-settings.grade;
    u.smear.value=settings.blur/100;
    u.rush.value=!still&&settings.speed?T.MathUtils.clamp((Math.abs(state.v)-24)/31,0,1):0;

    composer.render(dt);
  }};
});
