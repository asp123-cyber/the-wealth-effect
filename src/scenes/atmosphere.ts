import * as T from 'three'

// World-space motes. Each point computes its own circle of confusion from camera depth.
export function dust(scene:T.Scene, n:number, extent:number, focus:number, color=0xffce80) {
  const g = new T.BufferGeometry(), pts = new Float32Array(n*3), seeds = new Float32Array(n)
  let seed = 1845
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for(let i=0;i<n;i++){
    pts[i*3] = (rand()-.5)*extent*1.72
    pts[i*3+1] = (rand()-.5)*extent
    pts[i*3+2] = (rand()-.63)*focus*2.55
    seeds[i] = rand()
  }
  g.setAttribute('position',new T.BufferAttribute(pts,3))
  g.setAttribute('seed',new T.BufferAttribute(seeds,1))
  const m = new T.ShaderMaterial({
    uniforms:{time:{value:0},size:{value:1},focus:{value:focus},tint:{value:new T.Color(color)},alpha:{value:1}},
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`
    uniform float time, size, focus;
    attribute float seed;
    varying float vAlpha,blur,vSeed;
    void main(){
      float a = time * (.13 + seed*.18) + seed * 455.;
      vec3 pos=position + vec3(sin(a)*.18,cos(a*1.45)*.12,sin(a*1.1)*.12)*focus*.24;
      vec4 v=modelViewMatrix*vec4(pos,1.);
      vec4 q = projectionMatrix * v;
      gl_Position=q;
      float z = max(.01,-v.z/focus);
      float b = abs(z-1.)/z;
      blur=smoothstep(.45, 1.8, b);
      vec2 screen=q.xy/q.w;
      float beam = exp(-pow(abs(screen.x-.4-.35*screen.y)*1.5,2.));
      float radius = .9 + 3.3*pow(seed,5.);
      gl_PointSize=clamp((radius+min(b*b,18.)*1.7)*size, 1., 44.);
      vAlpha=(.019+pow(seed,3.)*1.36)*(.19+beam*1.13)*(.75+.25*sin(a*5.))*(1.-.69*blur)*smoothstep(.09,.27,z);
      vSeed=seed;
    }`,
    fragmentShader:`
      uniform vec3 tint;
      uniform float alpha;
      varying float vAlpha,blur,vSeed;
      void main(){
        vec2 c = gl_PointCoord*2.-1.; float r=dot(c,c);
        float shape=mix(exp(-r*3.8),(.36+.48*r)*(1.-smoothstep(.48,1.,r)),blur);
        gl_FragColor=vec4(mix(tint,vec3(1.,.92,.75),.3*vSeed),vAlpha*shape*alpha);
        #include <colorspace_fragment>
      }`
  })
  const cloud=new T.Points(g,m)
  cloud.frustumCulled=false
  scene.add(cloud)
  return {cloud,uniforms:m.uniforms}
}

// Perspective shafts use a slowly drifting noise field sampled along the light cone.
export function air(scene:T.Scene) {
  const m=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{time:{value:0},aspect:{value:1},spot:{value:new T.Vector2(.68,.5)},intensity:{value:1},storm:{value:0}},
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`
    varying vec2 vUv;
    uniform float time,aspect,intensity,storm;
    uniform vec2 spot;
    float h(vec2 p) {
      vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float n(vec2 p){
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
    }
    void main(){
      vec2 st=vec2((vUv.x-spot.x)*aspect,vUv.y-spot.y);
      float len=max(.14,.93-st.y);
      vec2 uv=vec2((st.x-.53*st.y)/len,st.y);
      float t=time*.024;
      float streak=.56+.36*n(vec2(uv.x*8.+t,uv.y*.4))+.21*n(vec2(uv.x*34.-t*2.,uv.y))+.1*n(vec2(uv.x*128.+t,uv.y));
      vec2 q=st*vec2(2.9,3.6)+vec2(t,-t);
      float fog=.45+.32*n(q)+.32*n(q*2.32-t)+.14*n(q*5.8+t)+.06*n(q*15.8-t);
      float shaft=(.54*exp(-4.*uv.x*uv.x)+.25*exp(-.82*uv.x*uv.x)+.2*exp(-22.*uv.x*uv.x))*streak;
      float b=exp(-dot(st,st)*4.4);
      float sky=shaft*pow(max(.0,.64+st.y),2.1);
      vec3 col=vec3(.0026,.0031,.0035)+(sky*vec3(.094,.07,.043)+b*vec3(.024,.028,.022))*fog*intensity;
      col+=vec3(.045,.027,.009)*exp(-14.*dot(st,st))*intensity;
      col+=vec3(.002,.0035,.003)*storm;
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(2,2),m)
  mesh.renderOrder=-100; mesh.frustumCulled=false;scene.add(mesh)
  return m.uniforms
}
