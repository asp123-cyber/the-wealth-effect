import{t as ie,b as se,q as re}from"./index-CySLo4R_.js";import{e as ne,f as ce,P as A,h as le,s as ve,B as Y,c as B,d as ue,V as J,C as j,M as Q,t as de,u as fe,v as pe,q as H,R as he,w as me,o as we,x as ye,S as ge,A as xe,N as be,g as Me,i as ee}from"./three-CUFhGlBf.js";import"./motion-BiKpgMyt.js";const m=`
  uniform float uTime, uMove, uP, uMood, uCrash, uShock, uTrack, uTicker, uWidth;
  uniform vec3 uGlow;
  float sat(float t) {return clamp(t,0.,1.);}
  float sq(float t) {return t*t;}
  float hash(float f){return fract(sin(mod(f,655.0)*12.9898)*4375.5453);}
  const vec3 green = vec3(.003,.86,.355);
  const vec3 red = vec3(1.,.047,.084);
  const vec3 gold = vec3(1.,.66,.25);
`,V=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`,ke=`
  varying vec2 vUV;
  void main() {
    vUV=uv;
    gl_Position=vec4(position.xy,0.9999,1.);
  }
`,Se=m+`
  varying vec2 vUV;
  uniform float uAspect, uPitch;
  float gnoise(vec2 p) {
    vec2 i=floor(p);
    vec2 w=fract(p); w*=w*(3.-2.*w);
    float n=i.x+i.y*69.;
    return mix(mix(hash(n),hash(n+1.),w.x),mix(hash(n+69.),hash(n+70.),w.x),w.y);
  }
  void main() {
    vec2 q=(vUV-vec2(.56,.49))*vec2(uAspect,1.);
    q.y-=uPitch;
    // High-altitude haze catches the light from the trading floor.
    vec2 n=q*vec2(4.,5.)+vec2(uMove*.08+uTrack*.23,-uTime*.1);
    float mist=.6*gnoise(n)+.25*gnoise(n*2.5)+.15*gnoise(n*8.);
    vec2 wp=q-vec2(.35, .3);
    float k=exp(-length(wp*vec2(2.,1.8)));
    float stratum=exp(-abs(q.y+.025)*8.-abs(q.x)*1.5);
    float layer=exp(-abs(q.y-.075)*4.-abs(q.x)*1.8);
    float beam=(q.x-.1-.62*q.y)/(1.45-q.y);
    float shafts=gnoise(vec2(beam*13.,uTime*.08))*.68 + .32*gnoise(vec2(beam*73.,uTime*.064));
    vec3 c=(.025*stratum+.1*layer+.032*k)*uGlow*mist;
    c+=k*shafts*shafts*mix(uGlow,vec3(1.),.22)*.07;
    c+=vec3(.002,.004,.008)*(.75+.2*mist)*(1.-uCrash*.9);
    c+=uGlow*vec3(.58,.31,.24)*.08*uCrash*mist;
    c+=uGlow*layer*uShock*.11*mist;
    c*=1.-.65*smoothstep(.26,.68,distance(vUV,vec2(.58,.54)));
    gl_FragColor=vec4(c,1.);
    ${V}
  }
`,Pe=`
  varying vec3 v;
  void main(){
    v=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
  }
`,Ce=m+`
  varying vec3 v;
  vec2 grid(vec2 p) { vec2 d=max(fwidth(p),vec2(.0001));
    return (1.-smoothstep(vec2(0.),d*1.25,abs(fract(p+.5)-.5)))*(1.-smoothstep(vec2(0.),vec2(.75),d));
  }
  void main(){
    vec2 p=v.xz;
    vec2 g = grid(p/1.2);
    vec2 gl = grid(p/6.);
    vec2 dots=grid(p/1.2+.025);
    float shift=fract((v.z+hash(floor(p.x/1.2)) * 20. -uMove*10.)*.04);
    float signal=exp(-shift*22.);
    float d = length(cameraPosition-v);
    float fade = smoothstep(5.,11.,d)*exp(-d*.032);
    float alpha=.034*(g.x+g.y)+.085*(gl.x+gl.y)+.22*dots.x*dots.y+g.x*signal*.41;
    vec3 col=mix(uGlow,vec3(1.),.15)*alpha*fade;
    gl_FragColor=vec4(col,1.);
    ${V}
  }
`,E=`
  // Smooth trend, frequent reversals and discrete open/close noise.
  float trend(float i,float row) {
    float x=i-uTrack/1.2;
    float seed=uTicker*.86+row*8.2;
    float r=abs(row);
    float base=7.7+min(r*.46,4.)+sin(row*8.36)*min(1.0,r)*4.3;
    float cycle=sin(x*.123+row*.41)*4.3+sin(i*.63+seed+.46*uMove)*.95
         +sin(i*.32+seed-uMove*.23)*.48;
    float shock=(4.*sin(i*.3+row+uMove)*uShock-12.*uCrash*sat(.6+.28*sin(i*.2+row*1.5)));
    return max(.86,base+cycle*uMood+shock);
  }
  float price(float i,float row) {
    float seed=uTicker*.86+row*8.2;
    return max(.38,trend(i,row) + sin(i*1.63+.6+seed)*.61
      + .32*cos(i*2.3+seed*1.8+uMove*.8)+.28*sin(i*3.74+seed+.6*uMove));
  }
`,ze=m+E+`
  attribute vec3 aPeriod; // period, depth lane, reflection
  attribute float aWick;
  varying vec2 vUV;
  varying vec3 vWorld, vNormal, vSize;
  varying vec4 vStyle;
  varying float vFade;
  void main() {
    float i=aPeriod.x;
    float row=aPeriod.y;
    float primary=1.-step(.5,abs(row));
    float o=price(i,row), c=price(i+1.,row);
    float lengthY=abs(c-o)+.14;
    float seed=i*3.11+row*18.63;
    float noise=hash(seed);
    float thin=mix(1.,.88,primary);
    float wickLow=.44+noise*1.3;
    float wickHigh=.52+1.6*hash(seed+13.4);
    float width=mix(.71*thin,.067,aWick);
    vec3 dim=vec3(width,lengthY+(wickHigh+wickLow)*aWick,width);
    float y=(c+o)*.5+.5*(wickHigh-wickLow)*aWick;
    vec3 center=vec3(i*1.2,y,-row*6.8);
    float xdist=abs(center.x-uTrack);
    float entrance=smoothstep(0.,.19,uP+.12-.13*noise);
    if(uCrash<.001) {
      center.y+=mix(-7.2,0.,entrance)*(noise*.7+.3);
    }
    vec3 w=center+dim*position;
    if (aPeriod.z<0.) {
      w.y=-center.y+dim.y*position.y;
      w.x+=.035*sin(w.y*24.+uMove*1.1);
    }
    vWorld=w;
    vNormal=normal;
    vUV=uv;
    vSize=dim;
    vec4 mv=viewMatrix*vec4(w,1.);
    float d=-(viewMatrix*vec4(center,1.)).z;
    float front=1.-step(-.5,row);
    float far=exp(-max(0.,d-15.)*.027);
    vFade=far*mix(.35,1.,primary)*mix(1.,.37,uCrash);
    // Keep a clear aisle for the tracking camera.
    vFade*=mix(1.,smoothstep(6.2,10.,xdist),front);
    vFade*=smoothstep(2.7,8.,d);
    vFade*=mix(1.,.54,1.-step(.5,abs(row-1.)));
    if(primary<.5 && front<.5) vFade*=.46;
    vStyle=vec4(step(0.,c-o),aWick,noise,aPeriod.z);
    gl_Position=projectionMatrix*mv;
    if(vFade<.004)gl_Position=vec4(2.,2.,2.,1.);
  }
`,Fe=m+`
  varying vec3 vWorld,vNormal,vSize;
  varying vec2 vUV;
  varying vec4 vStyle;
  varying float vFade;
  uniform sampler2D uStudio;
  void main(){
    float signUp=vStyle.x, wick=vStyle.y, noise=vStyle.z, refl=vStyle.w;
    float primary=1.-step(1.,abs(vWorld.z));
    vec3 N=normalize(vNormal);
    vec3 E=normalize(cameraPosition-vWorld);
    float fr=pow(1.-abs(dot(N,E)),3.);
    vec3 R=reflect(-E,N);
    vec2 tuv=vec2(atan(R.z,R.x)*.15915494+.5,asin(clamp(R.y,-1.,1.))*.31830989+.5);
    vec3 env=texture2D(uStudio,tuv).rgb;
    vec2 uv=abs(vUV-.5);
    float width=vSize.x;
    vec2 uvDist=(.5-uv)*vec2(width,mix(vSize.y,width,abs(N.y)));
    float dist=min(uvDist.x,uvDist.y);
    float thickness=max(.012,1.2*fwidth(dist));
    float edge=1.-smoothstep(0.,thickness,dist);
    float halo=exp(-dist*34.);
    // Satin core, transparent-looking edge bands and sharp polished bevels.
    float strip=.08*sin(uv.x*14.6+vWorld.y*.4+noise*6.);
    float interior=pow(.5+.5*cos(vUV.x*19.+vWorld.y*.28),6.);
    float sheen=pow(.5+.5*cos(vWorld.y*1.45+vWorld.x*.39+uTime*.8),18.);
    vec3 base=mix(red,green,signUp);
    base=mix(base,vec3(1.,.023,.01),uCrash*.87);
    float value=signUp>.5 ? sat(uMood*.5+.5):sat(.5-uMood*.5);
    float side=max(.12,.26*N.x+.39*N.z+.58*abs(N.y));
    float body=side*(.35+vUV.y*.65+strip)+interior*.138+.42*fr+sheen*.23+.48*halo;
    body=mix(body,.89+side*.54,wick);
    vec3 c=body*base+(.35+.95*value)*edge*mix(base,vec3(1.),.23)*(1.-wick*.9);
    c+=mix(base,vec3(1.),.29)*min(env,vec3(2.))*(.34+.19*fr);
    c+=max(N.y,0.)*base*.37;
    float gain=vFade*(.58+.52*value)*(.72+.4*noise)*(1.-signUp*.19);
    if(refl<0.) {
      float ripple=.2+.8*hash(floor(gl_FragCoord.y*.83)+floor(uMove*7.));
      gain*=.19*ripple*exp(vWorld.y*.09);
    }
    c*=gain;
    c+=.014*uGlow*(1.-primary)*sat(vFade*8.);
    gl_FragColor=vec4(c,1.);
    ${V}
  }
`,Ve=m+E+`
  attribute vec3 aPeriod;
  varying vec2 vUV;
  varying vec3 vColor;
  varying float vSignal;
  void main(){
    float i=aPeriod.x, row=aPeriod.y;
    float o=price(i,row), c=price(i+1.,row);
    float high=(o+c)*.5;
    float noise=hash(i*12.7+row);
    vec3 w=vec3(i*1.2+position.x*1.42,uv.y*high,-row*6.8);
    vec4 mv=viewMatrix*vec4(w,1.);
    float d=-mv.z;
    float f=smoothstep(4.,12.,d)*exp(-max(0.,d-18.)*.044)*mix(.22,1.,1.-step(.5,abs(row)));
    vColor=mix(mix(red,green,step(o,c)),uGlow,.45)*f;
    vUV=uv;
    vSignal=fract(noise+uMove*.37);
    gl_Position=projectionMatrix*mv;
    if(row<0.)gl_Position=vec4(2.,2.,2.,1.);
  }
`,Te=m+`
  varying vec2 vUV;
  varying vec3 vColor;
  varying float vSignal;
  void main(){
    float dx=abs(vUV.x-.5);
    float core=exp(-dx*240.);
    float glow=exp(-dx*6.);
    float profile=pow(vUV.y,4.)+exp(-vUV.y*25.);
    float pulse=exp(-abs(vSignal-vUV.y)*36.);
    gl_FragColor=vec4(vColor*(glow*(.006+.123*profile)+core*(.052+.68*pulse)),1.);
    ${V}
  }
`,Ue=m+E+`
  attribute vec3 aPeriod;
  varying vec2 v;
  varying vec3 c;
  varying float z;
  void main(){
    float i=position.x, k=aPeriod.x, row=aPeriod.y;
    float glow=mix(.44,1.,1.-step(.5,abs(k)));
    float height=trend(i,row)-.07;
    float phase=sin(i*.74+uTime-row*4.)*.16;
    float accent=step(.5,k);
    float primary=1.-step(.5,abs(row));
    if(k>0.)height+=sin(i*.32+uTime*.25+k*.23)*1.23-.73-k*.038;
    if(k<0.)height=price(floor(i),row)*(1.-fract(i))+price(floor(i)+1.,row)*fract(i);
    vec3 w=vec3(i*1.2,height+position.y*.47+phase,-row*6.8+.76+.21*k);
    v=vec2(i*.089+.09*k,position.y);
    vec4 mv=viewMatrix*vec4(w,1.);
    float d=-mv.z;
    float f=mix(.17,1.,primary)*smoothstep(3.,9.,d)*exp(-max(0.,d-18.)*.032);
    c=mix(uGlow,mix(gold,vec3(1.),.23),primary*(1.-accent))*f*glow*(1.-.35*accent);
    gl_Position=projectionMatrix*mv;
    z=accent;
  }
`,Ae=m+`
  varying vec2 v;
  varying vec3 c;
  varying float z;
  void main(){
    float dist=abs(v.y);
    float h=max(.021,fwidth(v.y)*.72);
    float bright=.3+exp(-fract(-v.x+uMove*.29)*11.)*4.;
    float core=(1.-smoothstep(0.,h,dist))*(.75+.68*(1.-z));
    float halo=.24*exp(-dist*7.);
    gl_FragColor=vec4(c*(core+halo)*bright,1.);
    ${V}
  }
`,qe=m+`
  varying vec3 vColor;
  varying float vStretch;
  uniform float uPixels;
  void main(){
    float a=position.x, b=position.y, c=position.z;
    float lane=hash(a+17.);
    float drift=fract(uMove*(.015+.03*lane+uShock*.09)+b);
    float y=mix(drift,1.-drift,uCrash);
    vec3 w=vec3((a-.5)*75.+floor(uTrack/75.-a+1.)*75.+sin(b*30.+uMove)*.24,y*26.-3.,12.-c*64.);
    vec4 mv=viewMatrix*vec4(w,1.);
    float d=-mv.z;
    float brightness=pow(hash(b*14.),2.);
    vColor=mix(uGlow,gold,hash(c*15.))*(.24+brightness*2.8);
    vColor*=smoothstep(1.,9.,d)*exp(-max(d-12.,0.)*.025);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp((.026+.1*brightness)*uPixels/max(d,2.),1.6,16.);
    vStretch=lane;
  }
`,Ge=m+`
  varying vec3 vColor;
  varying float vStretch;
  void main(){
    vec2 q=gl_PointCoord-.5;
    q.x*=1.+.8*vStretch+uShock*.95;
    float r=dot(q,q);
    gl_FragColor=vec4(vColor*(exp(-r*51.)+.18*exp(-r*14.)),1.);
    ${V}
  }
`,_e=m+`
  varying vec2 v;
  varying float glow;
  void main(){
    float i=position.x;
    float lane=position.z;
    v=uv;
    vec3 w=position;
    w.y+=uv.y;
    float row=1.-step(.5,abs(lane-1.5));
    float displace=sin(i*1.1+uMove)*.81+cos(i*.4+uMove*1.6)*.64;
    // Echoes split away from the price line as the selloff steepens.
    w.y+=(displace+.7*sin(i*.36-lane*.82))*uShock*(1.-row)*1.3;
    w.x+=.4*sin(uTime*.88+lane*1.48)*(1.-row);
    w.y+=displace*.08*uShock*max(0.,-uv.y);
    glow=mix(.08,1.,row);
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  }
`,We=m+`
  varying vec2 v;
  varying float glow;
  void main(){
    float d=abs(v.y);
    float width=min(.4,max(.054,fwidth(v.y)*1.4));
    float core=1.-smoothstep(0.,width,d);
    float halo=exp(-d*5.)+.45*exp(-d*1.4);
    float under=step(v.y,0.)*exp(-d*.58)*(.6+sin(v.x*175.-uMove*1.3)*.28);
    float pulse=exp(-fract(uTime*.52-v.x)*31.);
    float lead=exp(-abs(v.x-1.)*14.);
    vec3 body=mix(1.45*uGlow,vec3(2.4,1.33,1.),.48)*core*2.4+uGlow*(halo+under*.56);
    vec3 c=body*(.78+1.5*pulse+.87*lead)*glow*smoothstep(.025,.12,uP);
    gl_FragColor=vec4(c,1.);
    ${V}
  }
`,Ne=m+`
  attribute vec3 aPeriod;
  varying vec3 V, N;
  varying vec2 shine;
  mat2 spin(float angle){
    float c=cos(angle), s=sin(angle);
    return mat2(c,s,-s,c);
  }
  void main(){
    float a=aPeriod.x, b=aPeriod.y, c=aPeriod.z;
    float column=floor(a*11.);
    float h=floor(b*(4.+exp(column*.273)*4.));
    float theta=c*6.28318;
    vec3 origin=vec3((column-5.)*1.76,2.+h*.154,3.-sq(column-5.)*.087);
    float energy=.6+uShock*1.35;
    float phase=sat((uP-.027-.058*a-.053*b)*4.8);
    float disperse=1.-pow(1.-phase,3.);
    float noise=hash(c*13.);
    float side=hash(a+c)-.5;
    float speed=hash(a*11.);
    vec3 drift=vec3(side*28.,hash(b*14.)*18.,noise*23.-14.)*energy;
    drift.y-=phase*energy*13.;
    // Broken facets of the ascending coin stacks separate ballistically.
    vec3 w=origin;
    w+=drift*disperse;
    float rain=fract(uMove*.17+noise);
    vec3 stream=vec3(side*43.+sin(b+uMove)*.86,25.-rain*29.,noise*33.-21.);
    w=mix(w,stream,smoothstep(.27,.68,uP));
    vec3 local=position*vec3(.76,.079,.29);
    local.x+=.12;
    local.xz=spin(theta)*local.xz;
    vec3 ns=normal;
    ns.xz=spin(theta)*ns.xz;
    float spinA=disperse*((a+b)*34.+uMove*4.);
    float spinB=disperse*(c*56.+uMove*1.7);
    local.xy=spin(spinA)*local.xy;
    local.yz=spin(spinB)*local.yz;
    ns.xy=spin(spinA)*ns.xy;
    ns.yz=spin(spinB)*ns.yz;
    float scl=mix(1.,.076+pow(speed,5.)*.89,disperse);
    w+=scl*local;
    V=normalize(cameraPosition-w);
    N=normalize(ns);
    shine=vec2(a,noise);
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  }
`,Be=m+`
  varying vec3 V, N;
  varying vec2 shine;
  uniform sampler2D uStudio;
  void main(){
    vec3 r=reflect(-normalize(V),N);
    vec2 uv=vec2(.5+atan(r.z,r.x)*.15915494,.5+asin(clamp(r.y,-1.,1.))*.31830989);
    vec3 ref=min(texture2D(uStudio,uv).rgb,vec3(3.));
    float fres=pow(1.-abs(dot(N,V)),4.);
    float a=shine.y;
    vec3 core=mix(gold,uGlow,uCrash*step(.16,a));
    float strip=pow(.5+.5*sin(r.x*8.+r.z*4.+uTime),16.);
    vec3 c=core*(.03+.52*ref+.34*fres+strip*1.36);
    c+=.15*ref*core;
    c*=mix(1.,.32+shine.x*uShock*1.38,uCrash);
    gl_FragColor=vec4(c,1.);
    ${V}
  }
`,je=m+`
  varying vec3 v;
  void main(){
    float r=length(v.xy);
    float streak=exp(-abs(v.y)*38.-abs(v.x)*1.25);
    vec3 color=mix(uGlow,vec3(1.),.57)*exp(-r*8.)*21.;
    color+=uGlow*(streak*3.+1.7*exp(-r*1.9));
    color*=smoothstep(.055,.14,uP)*(.8+.2*sin(uTime*8.));
    gl_FragColor=vec4(color,1.);
    ${V}
  }
`,De=`
  varying vec3 v;
  void main(){
    v=position;
    vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.);
    mv.xy+=position.xy;
    gl_Position=projectionMatrix*mv;
  }
`,{lerp:Z,smoothstep:F,degToRad:te}=ee,L=new Me,Re=new j(.027,.85,.59),$e=new j(1,.046,.09),Ie=new j(1,.03,.012),Ye=new j(1,.48,.095);function Ee(n){return{uStudio:{value:n.env},uGlow:{value:new j},uAspect:{value:1},uPitch:{value:0},uPixels:{value:1},uTime:{value:0},uMove:{value:0},uP:{value:0},uShock:{value:0},uCrash:{value:0},uTrack:{value:0},uMood:{value:0},uTicker:{value:0}}}function O(n){const t=new Float32Array(n);let s=70109853;for(let a=0;a<n;a++)s=Math.imul(s,1664525)+1013904223>>>0,t[a]=s/4294967296;return t}function K(n,t){const s=[];for(let a=-3;a<n;a++)for(let i=-56;i<56;i++)s.push(i,a,1),t&&s.push(i,a,-1);return s}function R(n,t){const s=new de;return s.index=n.index,s.attributes=n.attributes,s.setAttribute("aPeriod",new fe(new Float32Array(t),3)),s.instanceCount=t.length/3,s}function Xe(){const n=new pe().toNonIndexed(),t=new Y;for(const i of["position","normal","uv"]){const{array:w,itemSize:f}=n.getAttribute(i),S=new Float32Array(2*w.length);S.set(w),S.set(w,w.length),t.setAttribute(i,new B(S,f))}const s=n.getAttribute("position").count,a=new Float32Array(2*s);return a.fill(1,s),t.setAttribute("aWick",new B(a,1)),t}function He(){const n=[0,0,0,1,0,0,2,0,0,3,0,0];for(let t=1;t<12;t++)n.push(-1,t,0,1,t,0,2,t,0);return R(new A(112,2,448),n)}function Ze(n,t){const s=new he,a=new J,i=[[.18,.63,12],[.61,.42,17],[-.14,.38,18],[.64,-.36,14],[-.1,-.43,16],[-.43,.6,22]],w=ie.map((c,d)=>{const l=document.createElement("canvas");l.width=384,l.height=112;const e=l.getContext("2d"),u=new me(l);u.colorSpace=we;const h=new ye({map:u,transparent:!0,depthTest:!1,depthWrite:!1,toneMapped:!1}),g=new Q(new A(1,1),h);g.userData.id=d,g.renderOrder=10,n.add(g);let C="";function z(x){const{change:b,symbol:p}=re(d,x.state.bull,x.p),M=x.state.ticker===d,o=(b>0?"+":"")+b.toFixed(2)+"%",r=o+M;if(r===C)return;C=r,e.clearRect(0,0,384,112),e.save(),e.translate(192,52),e.scale(3.7,1);const v=e.createRadialGradient(0,0,0,0,0,52);v.addColorStop(0,"rgba(2,7,8,.83)"),v.addColorStop(.68,"rgba(2,7,8,.69)"),v.addColorStop(1,"rgba(2,7,8,0)"),e.fillStyle=v,e.fillRect(-52,-52,104,104),e.restore(),e.shadowColor="rgba(0,0,0,.9)",e.shadowBlur=20,e.font="500 44px monospace",e.fillStyle=M?"#ffda99":"#f3fffb",e.fillText(p,67,69),e.font="400 39px monospace",e.fillStyle=b>=0?"#62f5b0":"#fc7d80",e.fillText(o,195,69),e.fillStyle=M?"#ffda99":"#d6f8f2",e.beginPath(),e.arc(37,53,6,0,2*Math.PI),e.fill(),e.strokeStyle=e.fillStyle,e.lineWidth=1.5,e.beginPath(),e.arc(37,53,M?19:13,0,2*Math.PI),e.stroke(),u.needsUpdate=!0}return{mesh:g,paint:z}});function f(c,d){a.set(c,d),s.setFromCamera(a,t);for(const{mesh:l}of w)if(l.visible&&l.material.opacity>.2&&s.intersectObject(l,!1).length>0)return l.userData.id;return-1}function S(c,d){const l=c.w<780||c.w/c.h<1,e=Math.tan(te(t.fov*.5));for(let u=0;u<w.length;u++){const{mesh:h,paint:g}=w[u],[C,z,x]=i[u],b=u===c.state.ticker;if(h.visible=!l||u===0||u===1,!h.visible)continue;g(c);const p=x+.38*Math.cos(u*9+d*.5),M=(l?-.35+u*.8:C)+.023*Math.cos(u*4+d*.4)-.015*c.x,o=(l?.49+u*.15:z)+.021*Math.sin(u*9+d*.5)-.012*c.y;L.set(M*p*e*t.aspect,o*p*e,-p),h.position.copy(L.applyMatrix4(t.matrixWorld)),h.quaternion.copy(t.quaternion);const r=ee.clamp(c.w*.102,114,332)*(b?1.2:1)*Math.sqrt(14/p),v=2*p*e*r/c.h;h.scale.set(v,v*112/384,1),h.material.opacity=(b?1:.95)*F(c.p,0,.13)*(1-F(c.p,.87,1))}}return{update:S,hit:f}}function Le(){const t=[1.5,-1.5,-4.5,-8],s=49*t.length,a=new B(new Float32Array(s*6),3).setUsage(H),i=new B(new Float32Array(s*4),2).setUsage(H),w=[];for(let c=0;c<t.length;c++)for(let d=0;d<48;d++){const l=2*(c*49+d);w.push(l,l+1,l+2,l+1,l+3,l+2)}const f=new Y;f.setAttribute("position",a),f.setAttribute("uv",i),f.setIndex(w);function S(c,d,l){const{p:e,state:u}=c,h=u.volatility/100,g=.14/(.44+.56*h)*(1.52-.52*F(e,0,.72)),C=8.8+.5*g*h*(22+50*F(e,0,.71)),z=Math.min(1,c.w/c.h*.84+.28),x=d*(.54+.072*Math.sin(8*e))*z,b=d*1.78*z/Math.max(.21,e);for(let p=0;p<=48;p++){const M=Math.min(p/48,e),o=x+(M-e)*b,r=8.8+z*(C-8.8+g*se(M,u.volatility));for(let v=0;v<t.length;v++){const k=2*(v*49+p);a.setXYZ(k,o,r,t[v]),a.setXYZ(k+1,o,r,t[v]);const P=1+M-e;i.setXY(k,P,-8),i.setXY(k+1,P,2.1)}p===48&&l.position.set(o,r,1.59)}a.needsUpdate=i.needsUpdate=!0}return{geometry:f,move:S}}function oe(n,t){const s=new ne,a=new ce(45,1,.1,240),i=Ee(n),w=(o,r,v=!1)=>new ge({uniforms:i,vertexShader:o,fragmentShader:r,transparent:v,blending:v?xe:be,depthWrite:!v});function f(o,r,v,k=!1){const P=new Q(o,w(r,v,k));return P.frustumCulled=!1,s.add(P),P}const S=f(new A(2,2),ke,Se);S.material.depthWrite=!1,S.renderOrder=-4;const c=f(new A(240,240),Pe,Ce,!0);c.rotation.x=-Math.PI*.5;const d=f(R(Xe(),K(14,!0)),ze,Fe),l=f(R(new A(1,1),K(12,!1)),Ve,Te,!0);t||f(He(),Ue,Ae,!0);const e=t?Le():void 0,u=e?f(new A(13,5),De,je,!0):void 0;if(e){const o=f(e.geometry,_e,We,!0);o.material.side=le,o.material.forceSinglePass=!0;const r=R(new ve(1),Array.from(O(1500*3)));f(r,Ne,Be)}const h=t?void 0:Ze(s,a),g=new Y;g.setAttribute("position",new B(O(3900*3),3));const C=new ue(g,w(qe,Ge,!0));C.frustumCulled=!1,s.add(C);const z=new J;let x=0,b=0,p=-1;function M(o){const{p:r,w:v,h:k,state:P}=o,q=o.reduced?0:1,T=o.t*q,G=q*(o.show?.42*Math.sin(6*r):o.x),$=q*(o.show?.28*Math.sin(5*r):o.y),_=v/k,y=o.reduced?.39:r,I=t?0:42*(y-.5),X=p<0||Math.abs(p-r)>.2||o.reduced?1:1-Math.exp(-6.8*o.dt);if(p=r,x=Z(x,t?-1:P.bull?1:-1,X),b=Z(b,P.ticker,X),i.uPixels.value=n.renderer.getDrawingBufferSize(z).y,i.uP.value=r,i.uTicker.value=b,i.uTrack.value=I,i.uAspect.value=_,i.uTime.value=T,i.uMove.value=T*.65+r*5*q,i.uMood.value=x,i.uCrash.value=t?F(r,.012,.15):0,i.uShock.value=t?i.uCrash.value*P.volatility*.01:0,t?i.uGlow.value.copy(Ye).lerp(Ie,i.uCrash.value):i.uGlow.value.copy($e).lerp(Re,x*.5+.5),a.aspect=_,a.fov=46+8*F(1.3-_,0,1),a.updateProjectionMatrix(),t){const W=q*i.uShock.value,D=W*(.06+.19*Math.pow(Math.sin(y*9.3),12)),N=Math.sin(y*Math.PI),U=16.9+2.3*Math.sin(y*5.5)-2.1*Math.cos(y*9.6),ae=3.6*Math.cos(y*5.8)+G*2;a.position.set(ae,9.6+N*1.42+$*1.6,U),a.lookAt(G*.62+D*Math.sin(21*T),8.5+D*Math.sin(28*T),0),a.rotateZ((.072*N+.029*Math.sin(y*30)+.017*Math.sin(8*T))*W),i.uPitch.value=(a.position.y-8.5)/U,e.move(o,_*(U-1.5)*Math.tan(te(a.fov*.5)),u)}else{const W=12.7+14*(1-F(y,0,.32))+2.8*Math.sin(y*6.28)-7.8*F(y,.74,1),D=-6.1+9.6*F(y,.19,.78)+G*1.4+.55*Math.sin(T*.39),N=8.6+3.2*Math.cos(y*8)+.42*Math.cos(T*.53)+$*1.24,U=7.5+.68*Math.sin(4*y)+$*.31;a.position.set(I+D,N,W),a.lookAt(I-(o.show?.35:Math.min(2.1,_*1.1))+G*.41,U,0),a.rotateZ(-.061*x+.021*Math.sin(6.28*y)+.011*G),i.uPitch.value=(N-U)/W}a.updateMatrixWorld(),h?.update(o,T),g.setDrawRange(0,[1200,2700,3900][o.quality]),d.geometry.instanceCount=224*[9,14,17][o.quality],l.geometry.instanceCount=112*[7,12,15][o.quality]}return{scene:s,camera:a,update:M,hover:(o,r)=>(h?.hit(o,r)??-1)>=0,pick:(o,r,v)=>{const k=h?.hit(o,r)??-1;return k<0?!1:(v.ticker=k,!0)}}}const Qe=n=>oe(n,!1),et=n=>oe(n,!0);export{et as crash,Qe as default};
