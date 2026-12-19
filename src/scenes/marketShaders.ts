// All distances in this scene are in world units. Each financial instrument
// shares one time uniform, so scrubbing works in either direction.
const params = /* glsl */`
  uniform float uTime, uMove, uP, uMood, uCrash, uShock, uTrack, uTicker, uWidth;
  uniform vec3 uGlow;
  float sat(float t) {return clamp(t,0.,1.);}
  float sq(float t) {return t*t;}
  float hash(float f){return fract(sin(mod(f,655.0)*12.9898)*4375.5453);}
  const vec3 green = vec3(.003,.86,.355);
  const vec3 red = vec3(1.,.047,.084);
  const vec3 gold = vec3(1.,.66,.25);
`

const output = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

export const skyVert = `
  varying vec2 vUV;
  void main() {
    vUV=uv;
    gl_Position=vec4(position.xy,0.9999,1.);
  }
`
export const skyFrag = params + /* glsl */`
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
    ${output}
  }
`

export const floorVert = `
  varying vec3 v;
  void main(){
    v=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
  }
`
export const floorFrag = params + /* glsl */`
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
    ${output}
  }
`

const chart = /* glsl */`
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
`

export const candleVert = params + chart + /* glsl */`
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
`
export const candleFrag = params + /* glsl */`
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
    ${output}
  }
`

export const shaftsVert = params + chart + /* glsl */`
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
`
export const shaftsFrag = params + /* glsl */`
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
    ${output}
  }
`

export const ribbonVert = params + chart + /* glsl */`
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
`

export const ribbonFrag = params + /* glsl */`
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
    ${output}
  }
`

export const specksVert = params + /* glsl */`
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
`

export const specksFrag = params + /* glsl */`
  varying vec3 vColor;
  varying float vStretch;
  void main(){
    vec2 q=gl_PointCoord-.5;
    q.x*=1.+.8*vStretch+uShock*.95;
    float r=dot(q,q);
    gl_FragColor=vec4(vColor*(exp(-r*51.)+.18*exp(-r*14.)),1.);
    ${output}
  }
`

export const shockVert = params + /* glsl */`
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
`
export const shockFrag = params + /* glsl */`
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
    ${output}
  }
`

export const debrisVert = params + /* glsl */`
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
`
export const debrisFrag = params + /* glsl */`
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
    ${output}
  }
`
export const flareFrag = params + /* glsl */`
  varying vec3 v;
  void main(){
    float r=length(v.xy);
    float streak=exp(-abs(v.y)*38.-abs(v.x)*1.25);
    vec3 color=mix(uGlow,vec3(1.),.57)*exp(-r*8.)*21.;
    color+=uGlow*(streak*3.+1.7*exp(-r*1.9));
    color*=smoothstep(.055,.14,uP)*(.8+.2*sin(uTime*8.));
    gl_FragColor=vec4(color,1.);
    ${output}
  }
`
export const flareVert = `
  varying vec3 v;
  void main(){
    v=position;
    vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.);
    mv.xy+=position.xy;
    gl_Position=projectionMatrix*mv;
  }
`
