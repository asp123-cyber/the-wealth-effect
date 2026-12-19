import{R as xe,g as ye}from"./concept-Jc6yeJ9s.js";import{e as be,C as u,f as Me,M as ne,y as Se,S as De,z as Ce,P as Pe,G as se,J as ie,K as ze,g as B,w as Re,o as ke,Q as _e,A as Be,X as Ve,i as Ge}from"./three-CUFhGlBf.js";const Ie=ye(),le=[14464896,2435634,13371671,14016233].map(s=>new u(s)),ce=[16761984,10213631,16735022].map(s=>new u(s)),{smoothstep:c,lerp:fe,clamp:qe}=Ge,{sin:x,cos:W}=Math,Fe=`
  varying vec3 world;
  void main() {
    world=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,Le=`
  uniform vec3 tint;
  uniform float power, phase;
  varying vec3 world;
  void main() {
    float theta=atan(world.z,world.x);
    float y=max(0.,world.y);
    float rib=fract(theta * 28.64788976);
    float panel=fract(theta * 1.59154943);
    float sep=abs(panel-.5);
    float flute=.15+.85*pow(rib,4.);
    float wall=exp(-y*.84);
    float halo=exp(-y*.52)*(.36+.34*cos(3.*theta+phase));
    float rake=exp(-8.*abs(sin(3.*theta-phase*.23)));
    float slat=exp(-25.*abs(sep-.19));
    float led=1.-smoothstep(.001,.003,abs(sep-.19));
    float threshold=1.-smoothstep(.009,.022,abs(y-.05));
    float lamp=smoothstep(.12,.55,y)*(1.-smoothstep(3.,5.,y));
    vec3 col=vec3(.003,.004,.006);
    col+=tint*(.006+.03*wall+.19*flute*wall*(halo+rake));
    col+=(tint+.14)*(.11*slat*wall+.26*threshold+.32*lamp*led+.019*halo);
    col*=power;
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,We={uniforms:{color:{value:null},textureMatrix:{value:null},tDiffuse:{value:null},tint:{value:new u},power:{value:1},lamps:{value:1},mirror:{value:1}},vertexShader:`
    uniform mat4 textureMatrix;
    varying vec4 coord;
    varying vec3 world;
    void main() {
      world=(modelMatrix*vec4(position,1.)).xyz;
      coord=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,fragmentShader:`
    varying vec4 coord;
    varying vec3 world;
    uniform float power,lamps,mirror;
    uniform vec3 tint;
    uniform sampler2D tDiffuse;
    float noise(vec2 p) {
      vec3 x=fract(p.xyx*vec3(.1031,.1030,.0973));
      x+=dot(x,x.yzx+33.33);
      return fract((x.x+x.y)*x.z);
    }
    void main() {
      vec2 x=world.xz-vec2(0.,.11);
      vec2 q=abs(x)-vec2(.98,1.4);
      float d=length(x);
      float shadow=smoothstep(-.2,.7,max(q.x,q.y-.47));
      float tire=smoothstep(.03,.23,length(q*vec2(.81,1.)));
      float ring=abs(d-3.37);
      float rim=1.-smoothstep(.003,.003+fwidth(d),ring);
      float lens=1.-abs(normalize(cameraPosition-world).y);
      float grain=noise(x*385.);
      vec3 color=vec3(.022,.026,.032)+tint*(.65*rim+.025*exp(-ring*6.)+.037*(1.-smoothstep(2.2,4.,d)));
      color*=power;
      if (mirror>.5) {
        vec2 uv=coord.xy/coord.w;
        vec2 spread=vec2(.0006,.0025)*mix(.4,1.9,shadow);
        spread*=.45+grain;
        vec3 reflection=texture2D(tDiffuse,uv).rgb*.35;
        reflection+=(texture2D(tDiffuse,uv+spread).rgb+texture2D(tDiffuse,uv-spread).rgb)*.2;
        reflection+=(texture2D(tDiffuse,uv+spread*2.1).rgb+texture2D(tDiffuse,uv-spread*2.1).rgb)*.125;
        color+=min(reflection,vec3(2.8))*(.09+.33*lens*lens);
      }
      vec2 pool=vec2(abs(x.x)-.74,(x.y-3.51)*.42);
      color+=vec3(.60,.74,.85)*lamps*.32*exp(-dot(pool,pool)*2.2)*smoothstep(2.2,3.05,x.y);
      color*=(.02+.98*tire)*(.1+.9*shadow);
      color*=.90+.2*grain;
      color*=1.-.96*smoothstep(5.,12.,d);
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`};function Ae(){const s=document.createElement("canvas");s.width=256,s.height=128;const a=s.getContext("2d");a.translate(128,64);for(const[m,l,r]of[[128,1.6,.77],[89,7,.43],[54,36,.32],[10,7,.95]]){a.save(),a.scale(m,l);const g=a.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,`rgba(245,250,255,${r})`),g.addColorStop(.35,`rgba(194,220,255,${r*.37})`),g.addColorStop(1,"rgba(158,196,255,0)"),a.fillStyle=g,a.fillRect(-1,-1,2,2),a.restore()}const i=new Re(s);return i.colorSpace=ke,[-1,1].map(m=>{const l=new _e({map:i,color:new u(3,3,3),blending:Be,depthWrite:!1,depthTest:!1,transparent:!0}),r=new Ve(l);return r.position.set(m*.61,.631,2.23),r.scale.set(1.54,.77,1),r.renderOrder=8,r})}const Xe=({env:s})=>{const a=new be;a.background=new u(263174),a.environment=s;const i=new Me(26,16/9,.022,80),f=new u().copy(ce[0]),m=new ne(new Se(11.5,11.5,20,96,1,!0),new De({uniforms:{tint:{value:f},power:{value:0},phase:{value:0}},side:Ce,vertexShader:Fe,fragmentShader:Le}));m.position.y=9.8;const l=new xe(new Pe(64,64),{textureWidth:832,textureHeight:468,multisample:0,shader:We});l.rotation.x=-Math.PI/2,l.position.y=-.001;const r=l.material.uniforms;r.tint.value=f;const g=l.onBeforeRender,me=()=>{},S=new se(16765847,0,10,1.8),D=new ie(16773077,1),V=new ie(13229823,.26),C=new se(16768172,0,2,2);C.position.set(.31,.98,.5);const A=Ae();a.add(l,m,S,D,V,C,...A);const p=new Map,O=[];let G;const I={value:0},T={value:0};Ie.then(t=>{const v=t.clone();v.traverse(n=>{if(/^Wheel(Front|Rear)[RL]$/.test(n.name)&&O.push(n),n.name==="BodyDoorLColor1"&&(G=n),!(n instanceof ne))return;const o=n.material.name;if(p.has(o)){n.material=p.get(o);return}let e=n.material.clone();o==="Glass"&&(e=new ze({color:1186081,metalness:.66,roughness:.085,clearcoat:1,clearcoatRoughness:.04,transparent:!0,depthWrite:!1,opacity:.71})),o.startsWith("Paint")&&(e.metalness=.81,e.roughness=.255,e.normalScale.setScalar(.075),e.clearcoat=1,e.clearcoatRoughness=.055,e.onBeforeCompile=h=>{Object.assign(h.uniforms,{ribbon:I,brightness:T,tint:{value:f}}),h.fragmentShader=`uniform float ribbon, brightness; uniform vec3 tint;
`+h.fragmentShader.replace("#include <opaque_fragment>",`
              vec3 reflectionDir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
              vec3 surface=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
              float band=abs(reflectionDir.y-.28-reflectionDir.z*.32);
              float streak=1.-smoothstep(.004,.035,band);
              float spot=exp(-abs(surface.z-ribbon)*3.2);
              float edge=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
              outgoingLight+=brightness*tint*(.035+.36*edge)*(.8*streak+spot*1.7+.16*exp(-band*4.));
              #include <opaque_fragment>`)}),o==="Paint 1 Carmine"&&e.color.copy(le[0]),o==="Paint 2 Carmine"&&e.color.set(2105896),o==="Interior 3 Carmine"&&e.color.set(6566435),o==="Rim2"&&(e.roughness=.21,e.color.set(12103324)),o==="Rim1"&&(e.metalness=.75,e.color.set(3816512)),o==="Brake"&&e.color.set(11629354),o==="Signallight"&&(e.emissiveIntensity=0),p.set(o,e),n.material=e}),a.add(v)});const X=new B,$=new B,pe=new B(.2,.855,.47),de=new B(.015,.68,1.005),E=new u(16775667),ue=new u(14873855);let P=0,H=0,U=!1;return{scene:a,camera:i,update({p:t,t:v,dt:n,x:o,y:e,w:h,h:z,quality:ve,reduced:J,show:R,state:K,down:Q}){const y=h/z,b=J?0:1,Y=J?1:1-Math.exp(-n*6.5),M=c(t,.105,.13),d=.035+.965*c(t,.035,.245),w=c(t,.7,.985),he=c(t,.575,.785),Z=c(t,.81,.97),N=fe(-.045,2.22,c(t,0,.8));Q&&U&&!R?P=qe(P+(o-H)*1.6,-1.08,1.08):P*=Math.exp(-n*1.6),H=o,U=Q;const k=N+(R?0:P)+b*(o*.143+.026*x(.39*v)),q=k*(1-w)+2.06*w,j=(6.22+1.15*x(N))*Math.max(.93,1.64/y)*(R?1:y<.94?.98:1.145),ge=1.23+.34*x(t*6-1.2)+.32*Math.sin(t*4)+.2*e*b;X.set(x(q)*j,.57+(ge-.57)*Math.max(1,1.5/y),W(q)*j+.18).lerp(pe,w),$.set(.06*x(q),.57+.026*e,.24).lerp(de,c(t,.71,.98)),i.position.copy(X),i.lookAt($),i.aspect=y,i.fov=fe(26,58,Z),i.setViewOffset(h,z,0,R?0:z*(y<.9?.059:.033)*(1-w),h,z),i.updateProjectionMatrix();const ee=p.get("Paint 1 Carmine");ee&&ee.color.lerp(le[K.paint],Y);const te=p.get("Glass");te&&(te.opacity=.65-.35*Z);const F=p.get("Headlight");F&&(F.emissive.copy(ue),F.emissiveIntensity=13*M);const oe=p.get("Brakelight");oe&&(oe.emissiveIntensity=M*6);const ae=p.get("Dashboard");ae&&(ae.emissiveIntensity=M*1.95),G&&(G.rotation.z=-he*1.08);for(const _ of O){const L=_.name.includes("Front");_.rotation.set(-t*2.65-b*v*.068,0,L?-.13-.08*Math.cos(t*4):0,"ZXY")}A.forEach((_,L)=>{const we=x(k)*(L===1?1:-1);_.material.opacity=M*c(W(k)+we*.46,.3,.66)*(.7+.26*Math.cos(k))}),f.lerp(ce[K.studio],Y),m.material.uniforms.phase.value=t*3+b*v*.175,m.material.uniforms.power.value=d,r.power.value=d,r.lamps.value=M;const re=ve>0&&w<.96;l.onBeforeRender=re?g:me,r.mirror.value=re?1:0,T.value=d,I.value=3.1-6*c(t,.06,.69),S.position.set(1.6+.3*W(t*9),2.1,I.value),S.intensity=d*10,S.color.copy(f),D.position.set(-3.2,1.6,-2.2),D.color.copy(f).lerp(E,.27),D.intensity=d*2.3,V.position.set(2.2,3.8,2.6),V.intensity=d*.58,C.color.copy(E).lerp(f,.49),C.intensity=.063*d+.64*w,a.environmentIntensity=d*.96,a.environmentRotation.y=t*2.4+1.57+.018*b*v}}};export{Xe as default,Ie as ready};
