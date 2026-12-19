import{g as de,M as k,a7 as we,S as K,z as Fe,B as ne,j as Y,d as Me,A as We,t as Ce,P as ie,u as Ie,c as Ve,i as pe,a8 as je,a9 as Be,aa as Ge,b as ke,a3 as Te,J as he,G as xe,Z as Le,h as ze,v as Se,_ as ge,a0 as be,a4 as ve,y as Oe,ab as Ee,x as Pe,C as Ze,e as De,f as Re,ac as qe}from"./three-CUFhGlBf.js";import{R as He,g as Qe,m as Xe}from"./concept-Jc6yeJ9s.js";const le=e=>()=>((e=Math.imul(1664525,e)+1013904223|0)>>>0)/4294967296;let I;function Je(){if(I)return I;const e=512,t=new Uint8Array(e*e*4),o=le(83),s=new Float32Array(e*e),r=a=>a*a*(3-2*a),l=(a,i,n)=>a+(i-a)*n;for(let a=8;a<=e;a*=2){const i=Math.pow(8/a,.78),n=Float32Array.from({length:a**2},()=>o()-.5);for(let c=0;c<s.length;++c){const f=c%e*a/e,v=Math.floor(c/e)*a/e,u=Math.floor(f),y=(u+1)%a,b=Math.floor(v)*a,p=(b+a)%n.length,d=r(f-u);s[c]+=i*l(l(n[b+u],n[b+y],d),l(n[p+u],n[p+y],d),r(v-Math.floor(v))),a===8&&(t[4*c+1]=128+230*s[c])}}for(let a=0;a<s.length;++a)t[4*a]=pe.clamp(128+176*s[a],0,255),t[4*a+2]=255*o(),t[4*a+3]=255;return I=new je(t,e,e),I.wrapS=I.wrapT=Be,I.minFilter=Ge,I.magFilter=ke,I.generateMipmaps=!0,I.needsUpdate=!0,I}function Ue(e){return{uWind:{value:0},uDawn:{value:+e},uRise:{value:0},uSun:{value:new de(.68,.3,-.82).normalize()},uNoise:{value:Je()}}}const re=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`,me=`
uniform float uWind, uDawn, uRise;
uniform vec3 uSun;
uniform sampler2D uNoise;
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .11369, .13787));
  p3 += dot(p3, p3.yzx + 19.19);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 s) {return texture2D(uNoise,s).r;}
const vec3 gold = vec3(1.,.54,.185);
const vec3 blue = vec3(.32,.65,1.);
`;function Ae(e,t){const o=new k(new we(3100,48,24),new K({uniforms:t,side:Fe,depthWrite:!1,vertexShader:`
    varying vec3 vRay;
    void main() {
      vRay = position;
      gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z = gl_Position.w;
    }`,fragmentShader:me+`
    varying vec3 vRay;
    void main() {
      vec3 d=normalize(vRay);
      float el=max(.0,d.y);
      float facing=max(.0,dot(d,uSun));
      float dist=length(d-uSun);
      float air=exp(-el*4.);
      vec2 pos = d.xz / (el+.055) * .07;
      pos.x += uWind*.0009;
      float c = .62*noise(pos)+.23*noise(pos*2.67)+.15*noise(pos*8.5);
      float shade = smoothstep(.31,.74,c);
      float fog = exp(-el*13.);
      float az = max(0.,dot(normalize(d.xz),normalize(uSun.xz)));
      vec3 col;
      if (uDawn<.5) {
        col = vec3(.001,.003,.008) + vec3(.012,.039,.073)*air;
        col += (.4+.6*az)*fog*vec3(.115,.09,.069);
        col += vec3(.48,.80,1.) * (.0015 / (.013+dist*dist)+.003);
        col += vec3(.8,.9,1.) * .035 * pow(facing,8.);
        col += gold * 3. * (1.-smoothstep(.046,.0475,dist)) * (.82+.35*noise(d.xy*3.5));
        col *= 1.-.72*smoothstep(.48,.76,c);
        col += (.005+.225*pow(facing,20.)) * blue * shade * (1.-shade);
        vec2 star = vec2(atan(d.x,-d.z),d.y)*235.;
        float a=hash(floor(star));
        col+=pow(a,140.)*smoothstep(.08,.48,el)*.36*(1.-shade)*(1.-smoothstep(.0,.28,length(fract(star)-.5)));
      } else {
        float sus = sqrt(uRise);
        vec3 deep = mix(vec3(.012,.012,.032),vec3(.025,.061,.112),sus);
        vec3 amber = mix(vec3(.26,.05,.015),vec3(1.,.475,.13),sus);
        col = deep + (.43+.57*az)*air*(vec3(.15,.085,.063)+amber*.22);
        col += (.21+2.45*pow(az,3.))*exp(-el*10.)*amber;
        col += (.001 + .01*sus)*amber / (.008+dist*dist);
        col += vec3(.9,.67,.36)*(2.+14.*sus)*(1.-smoothstep(.043,.044,dist));
        float shroud = smoothstep(.36,.72,c) * smoothstep(.015,.22,el);
        col=mix(col,vec3(.153,.09,.058)*(.45+sus)*(.5+.5*az),shroud*.78);
        col+=pow(facing,5.)*(shade*(1.-shade))*amber*2.1;
        col+=shroud*shade*deep;
        col*=smoothstep(-.085,.04,d.y)*.8+.2;
      }
      gl_FragColor=vec4(col,1.);
    `+re+"}"}));o.renderOrder=-10,o.frustumCulled=!1,e.add(o)}function _e(e,t){const o=!t.uDawn.value,s=le(2344),r=[],l=[],a=[],i=[],n=[],c=(p,d,m,x,W,h,F,R,C)=>{r.push(p,d,m),l.push(x,W),i.push(h,F,R,C)};function f(p,d,m,x,W,h,F,R,C,ee,N,j,te){const T=[];if(C===4)T.push([1-.14,1],[-1+.14,1],[-1,1-.14],[-1,-1+.14],[-1+.14,-1],[1-.14,-1],[1,-1+.14],[1,1-.14]);else for(let g=0;g<C;g++)T.push([Math.cos(g/C*Math.PI*2),Math.sin(g/C*Math.PI*2)]);const q=Math.cos(ee)*.5,H=Math.sin(ee)*.5,oe=(g,z)=>T.map(([w,S])=>[p+w*g*q-S*z*H,d+w*g*H+S*z*q]),U=oe(x,W),A=oe(F,R);for(let g=0;g<U.length;g++){const z=(g+1)%U.length,w=U[g],S=U[z],Q=A[g],X=A[z],L=r.length/3,O=Math.hypot(w[0]-S[0],w[1]-S[1]);c(w[0],m,w[1],0,0,O,h,N,j),c(S[0],m,S[1],O,0,O,h,N,j),c(Q[0],m+h,Q[1],0,h,O,h,N,j),c(X[0],m+h,X[1],O,h,O,h,N,j),a.push(L,L+2,L+1,L+1,L+2,L+3)}if(te){const g=r.length/3;for(const[z,w]of A)c(z,m+h,w,z-p,w-d,F,R,N,-1);for(let z=1;z<A.length-1;z++)a.push(g,g+z+1,g+z)}}function v(p,d,m,x,W,h=0,F=0){const R=s()*500,C=h===0,ee=h===1,N=h===2,j=h===3,te=ee?14:4,T=C?1:N?5:j?3:2,q=N?.77:j?.895:.948,H=N?.91:j?.975:1,oe=N?[.53,.19,.132,.09,.058]:C?[1]:j?[.76,.15,.09]:[.88,.12];let U=0,A=x,g=W;const z=Math.floor(s()*5);for(let w=0;w<T;w++){const S=oe[w]*m,Q=A*H,X=g*H;f(p,d,U,A,g,S,Q,X,te,F,R,w===T-1&&!C&&s()<.5?5:z,!0),A=Q*q,g=X*q,U+=S}if(m>80&&!(p===135&&d===-74)){const w=Math.min(A,22)*(.07+s()*.26);if(f(p,d,U,A*.64,g*.68,w,A*.64,g*.68,te,F,R,6,!0),U+=w,N||m>170&&s()<.31){const S=m*(N?.21:.09);f(p,d,U,A*.25,g*.25,S*.39,1.5,1.5,6,0,R,7,!1),f(p,d,U+S*.39,.93,.93,S*.61,.13,.13,5,0,R,7,!1),n.push(p,U+S,d)}else s()<.62&&n.push(p+A*.3,U,d+g*.3)}}if(o){for(let p=-10;p<13;p++)for(let d=4;d>=-14;d--){if(p<-4&&d>-6)continue;const m=p*60+s()*10,x=d*60+s()*10;if(m>-37&&m<261&&x>-510||m>242&&m<425&&x>-292&&x<-95||m<-100&&x>124)continue;const W=Math.hypot(m-85,x+50);let h=(32+Math.pow(s(),1.86)*225)*(.82+Math.min(W/660,1));x>-240&&x<-86&&m>-225&&m<260&&(h=Math.min(h,80)),m<0&&m>-72&&(h=Math.min(h,45+s()*100)),m>240&&m<310&&(h=.29*h),v(m,x,h,19+s()*23,19+s()*23,Math.floor(s()*4),s()*.34)}v(311,-195,244,51,48,2,.15),v(381,-211,180,46,47,1),v(280,-248,152,39,43,3,.2),v(353,-114,125,50,40,0,-.14),v(135,-74,83.98,34,35,0)}else{for(let p=-12;p<=12;p++)for(let d=4;d>=-18;d--){if(d>0&&Math.abs(p)>4)continue;const m=p*72+s()*14,x=d*72+s()*13;if(Math.abs(p)<=1&&x>-450)continue;const W=21+s()*30,h=(s()**1.6*337+90)*(.91+Math.min(.52,Math.abs(x)/1500));v(m,x,h*(x<-457&&Math.abs(m+x*.115)<120?.67:1),W,21+s()*30,Math.floor(s()*4),s()*1.45-.56)}v(-53,189,317,40,51,3,.4),v(62,121,379,45,48,1),v(-44,63,358,35,50,0,.24),v(55,4,376,37,39,3,.42),v(-54,-116,386,45,53,2,.32),v(-94,-389,464,47,55,2,-.28),v(109,-342,426,46,60,3,-.2)}const u=new ne;u.setAttribute("position",new Y(r,3)),u.setAttribute("uv",new Y(l,2)),u.setAttribute("style",new Y(i,4)),u.setIndex(a),u.computeVertexNormals();const y=new k(u,new K({uniforms:t,vertexShader:`
      attribute vec4 style;
      varying vec3 vW,vN;
      varying vec2 vUv;
      flat varying vec4 vStyle;
      void main(){
        vW=position;
        vUv=uv;
        vN=normal;
        vStyle=style;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }
    `,fragmentShader:me+`
    varying vec3 vW,vN;
    varying vec2 vUv;
    flat varying vec4 vStyle;
    float line(float x,float w) {
      float aa=max(fwidth(x)*.55,.015);
      return (1.-smoothstep(w-aa,w+aa,abs(x)))*min(1.,w*2.3/aa);
    }
    void main(){
      vec3 toEye = cameraPosition-vW;
      float d=length(toEye);
      vec3 eye = toEye/d;
      vec3 refl=reflect(-eye,vN);
      float id = vStyle.z;
      float type = floor(vStyle.w+.5);
      vec2 span = vStyle.xy;
      vec2 edge = min(vUv,span-vUv);
      float slope = abs(vN.y);
      float level = smoothstep(0.,105.,vW.y);
      float tint = fract(id);
      vec2 repeatUV=vUv/vec2(type==2.?1.44:2.22,type==3.?4.6:3.8);
      vec2 cell=floor(repeatUV);
      vec2 panel=fract(repeatUV);
      float row=hash(vec2(cell.y,id));
      float room=hash(vec2(cell.x+id,cell.y));
      float night=1.-uDawn;
      float glazing=line(panel.x-.5,.413)*line(panel.y-.555,type==3.?.41:.35);
      vec3 cool = mix(vec3(.009,.026,.041),vec3(.047,.048,.053),tint);
      vec3 dark = mix(vec3(.003,.006,.011),vec3(.011,.012,.016),tint);
      float metallic=pow(1.-abs(dot(vN,eye)),2.);
      float flint=dot(refl,uSun);
      float daylight=.15+.85*uRise;
      vec3 sun = mix(vec3(1.,.258,.067),vec3(1.,.51,.19),uRise);
      vec3 ambient = mix(cool*.56,vec3(.155,.084,.05)*daylight,uDawn);
      float tiling = hash(vec2(cell.x,id));
      float n = noise(refl.xy*1.78+tiling*.016);
      vec3 col = dark+ambient*mix(.1,1.,glazing)*(.23+.36*tiling+.6*n+metallic);
      col+=glazing*cool*smoothstep(-.3,.6,refl.y)*.32;
      col+=glazing*mix(blue*.13,sun*daylight*3.,uDawn)*pow(max(flint,.0),21.)*(.31+.69*n);
      col+=glazing*mix(blue*.18,sun*daylight*5.,uDawn)*pow(max(flint,.0),310.);
      if(type<0.){
        vec2 grid=fract(vUv*vec2(.33,.215));
        col = mix(vec3(.008,.013,.018),vec3(.109,.066,.036)*daylight,uDawn);
        col*=.43+.41*step(.12,grid.x)+.16*step(.12,grid.y);
      } else if(type<6.){
        vec3 lamp = mix(gold,blue,.94*step(.69,fract(id*.182+row*.31)));
        lamp = mix(lamp,vec3(1.,.9,.78),.52*tiling);
        float chance = .76+.14*fract(id*.29)-.25*step(.73,row)+.1*step(row,.16);
        float lit = smoothstep(chance,chance+.046,room+.032*sin(uWind*1.12+room*300.+cell.y));
        float blinds=.51+.49*step(.17+.48*hash(cell),panel.y);
        float lintel=1.+.95*line(panel.y-.79,.062);
        float strip = line(edge.y-.45,.19)+.225*line(edge.y-.53,.6);
        if(type==3.)strip+=.39*line(panel.y-.098,.043)*step(.82,row);
        if(type==1. || type==4.)strip+=line(edge.x-.19,.14)*.59;
        if(type==5.)strip+=.41*line(panel.x-.51,.19)+.11;
        float glow=(night+uDawn*(.135-.12*uRise))*(.175+.68*row);
        float windowLight=lit*blinds*lintel*glazing*(.55+.90*room);
        col += glow*(lamp*windowLight+strip*mix(gold,blue,step(.78,tint))*1.28);
        col += mix(blue*.047,sun*.58,uDawn)*line(edge.x-.04,.079)*(.1+.9*level);
      } else {
        col+=gold*step(6.5,type)*(.45+.2*sin(vW.y*.4));
      }
      float road=exp(-vW.y*.13);
      float depth=1.-exp(-d*mix(.00154,.0012,uDawn));
      float key=max(.0,dot(-eye,uSun));
      vec3 haze=mix(vec3(.019,.046,.064)+.035*blue*key,vec3(.249,.104,.048)*daylight+pow(key,5.)*sun*(.21+.73*uRise),uDawn);
      if(night>.5){
        col*=.48+.52*level;
        col+=gold*(.23*road*(.41+2.*noise(vW.xz/42.)));
        col+=.065*vec3(1.,.337,.126)*exp(-vW.y*.021);
      }else {
        float scatter=pow(key,10.)*uRise;
        col*=.33+.67*smoothstep(178.,400.,vW.y);
        col+=sun*scatter*(.06+.19*pow(max(.0,dot(vN,uSun)),1.4));
        col+=sun*exp(-abs(vW.y-277.)*.011)*(.04+.13*uRise);
      }
      col=mix(col,haze,depth*depth*.84+depth*.14);
      gl_FragColor=vec4(col,1.);
    `+re+"}"}));e.add(y);const b=new ne;b.setAttribute("position",new Y(n,3)),e.add(new Me(b,new K({uniforms:t,depthWrite:!1,transparent:!0,blending:We,vertexShader:`
    uniform float uWind;
    varying float vFlash;
    void main() {
      vFlash=.22+smoothstep(.83,.99,cos(uWind*4.+position.x));
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      gl_PointSize=clamp(2300./gl_Position.w,2.,29.);
    }`,fragmentShader:`
    varying float vFlash;
    void main() {
      float radius = length(gl_PointCoord-.5);
      gl_FragColor=vec4(1.,.039,.008,(exp(-radius*7.)+.94*exp(-radius*31.))*vFlash);
    }`})))}function Ye(e,t){const o=new K({uniforms:t,vertexShader:`
      attribute vec4 cell;
      varying vec2 vUV;
      varying vec3 vP;
      varying float depth;
      uniform float uWind;
      void main() {
        vP=cell.xyz+vec3(sin(uWind*.14+cell.x)*6.,0.,0.);
        vUV=position.xy;
        vec4 pos = viewMatrix*vec4(vP,1.);
        pos.xy+=vUV*vec2(1.,.31)*cell.w;
        depth=-pos.z;
        gl_Position=projectionMatrix*pos;
      }
    `,fragmentShader:me+`
      varying vec2 vUV;
      varying vec3 vP;
      varying float depth;
      void main() {
        vec2 p = vUV * vec2(.55,.175) + vP.xy * .019;
        float volume = 1.-dot(vUV,vUV);
        float n=noise(p*.44)*.7+noise(p*1.3)*.19+noise(p*3.35)*.11;
        float d = volume*.93+n-.745;
        float a = smoothstep(.0,.72,d)*smoothstep(.0,.34,volume);
        vec3 ray=normalize(vP-cameraPosition);
        float glow=pow(max(.0,dot(uSun,ray)),4.);
        float top=smoothstep(-.2,.9,vUV.y);
        float scattering = .06+glow*.75 + top*.57;
        vec3 sun = mix(vec3(1.,.22,.08),vec3(1.,.59,.27),uRise);
        vec3 col = mix(vec3(.033,.018,.024),vec3(.11,.082,.072),uRise);
        col+=sun*scattering*(.19+1.18*top)*max(.0,.99-d)*(.54+.58*uRise);
        col+=sun*glow*(.18+.32*uRise);
        col+=sun*exp(-depth*.014)*.24;
        gl_FragColor=vec4(col,a*.77*smoothstep(0.,14.,depth));
      `+re+"}",transparent:!0,depthWrite:!1}),s=new Ce,r=new ie(2,2);s.setIndex(r.index),s.setAttribute("position",r.getAttribute("position"));const l=[],a=le(381);for(let n=0;n<16;n++){const c=-1350+n*97,f=345-.135*c;for(let v=-2;v<=2;v++)l.push((v+a()-.5)*f*.75,267+a()*72,c,132+a()*f*.52)}s.setAttribute("cell",new Ie(new Float32Array(l),4)),s.instanceCount=l.length/4;const i=new k(s,o);i.frustumCulled=!1,i.renderOrder=2,e.add(i)}function Ke(e,t){const o=new ne,s=le(9),r=Float32Array.from({length:1700*3},()=>(s()-.5)*80);o.setAttribute("position",new Ve(r,3));const l=new Me(o,new K({uniforms:t,blending:We,transparent:!0,depthWrite:!1,vertexShader:`
      varying float vOpacity;
      uniform float uWind,uRise;
      void main() {
        vec3 p=mod(position-cameraPosition+40.+vec3(uWind*.33,uWind*.89,0.),80.)-40.;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
        vOpacity=(.52+.36*sin(position.x*81.+uWind))*uRise*(1.-smoothstep(28.,40.,length(p)));
        gl_PointSize=clamp(92./gl_Position.w,2.,34.);
      }`,fragmentShader:`
      varying float vOpacity;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.68,.23,vOpacity*(.78*exp(-d*7.)+1.-smoothstep(.01,.136,d)));
      }`}));l.frustumCulled=!1,l.renderOrder=5,e.add(l)}const M=(e,t=.38,o=.32)=>new Le({color:e,metalness:t,roughness:o,side:ze}),ce=(e,t,o)=>new Pe({color:new Ze(e,t,o),side:ze}),ye=(e,t,o)=>new de(e,t,o),D=M(16313818,.12,.28),E=M(2503489,.57,.22),P=M(11645356,.84,.16),V=M(1252908,.68,.133),ae=M(7487522,.1,.46),ue=M(12156992,.66,.22),G=ce(.67,1.12,1.69),_=ce(2.14,1.16,.37),se=ce(5,.018,.003),Z=ce(.79,.36,.12);class ${meshes=new Map;add(t,o,s=0,r=0,l=0){let a=this.meshes.get(t);a||this.meshes.set(t,a=[]);const i=o.index?o.toNonIndexed():o;i.deleteAttribute("uv"),i.deleteAttribute("tangent"),i.translate(s,r,l),a.push(i)}box(t,o,s,r,l,a,i){this.add(t,new Se(l,a,i),o,s,r)}oval(t,o,s,r,l,a,i){this.add(t,new we(1,18,12).scale(l,a,i),o,s,r)}beam(t,o,s,r,l,a,i,n){const c=ye(l-o,a-s,i-r),f=new Oe(n,n,c.length(),7);f.applyQuaternion(new Ee().setFromUnitVectors(ye(0,1,0),c.normalize())),this.add(t,f,(o+l)/2,(s+a)/2,(r+i)/2)}group(){const t=new ve;for(const[o,s]of this.meshes){const r=Xe(s);t.add(new k(r,o))}return this.meshes.clear(),t}}function $e(){const e=new $;function t(r,l,a,i,n=0,c=0){const f=new ne,v=[],u=[],y=l.concat(l.slice().reverse().map(([p,d])=>[p,-d]));for(const[p,[d,m]]of y.entries()){v.push(d,a,m,d+n,a+i,m+Math.sign(m)*c);const x=p*2,W=(x+2)%(y.length*2);if(u.push(x,W,x+1,W,W+1,x+1),p>0&&p<l.length-1&&u.push(1,x+1,x+3),p===l.length-1)for(let h=0;h<l.length-1;h++){const F=h*2+1,R=(y.length-h-1)*2+1;u.push(F,R,F+2,F+2,R,R-2)}}f.setAttribute("position",new Y(v,3)),f.setIndex(u);const b=f.toNonIndexed();b.computeVertexNormals(),e.add(r,b)}const o=[[-28.4,4.7],[-26,5.4],[-14,5.84],[4,5.85],[14,5.5],[22,4.18],[27,2.32],[30,.12]];t(E,o,-1.65,4.51,1.3,.16),t(G,o,.055,.14,.04,.015);const s=o.map(([r,l])=>[r+1.3,l+.18]);t(D,s,2.82,1.27,.32,.04),t(_,s,4.09,.085,.01,.06),t(ae,s,4.14,.09);for(const r of[-1,1]){for(let a=0;a<15;a++){const i=(a-8)*2.34,n=(i<-14?5.78+(i+14)*.035:i>4?5.94-.034*(i-4):5.93)*r;e.oval(a%6===2?Z:V,i,1.96,n,.91,.24,.11)}const l=[[-26,5.3],[-12,5.86],[6,5.82],[16,5.45],[23,4.1],[28,2.26],[31,.14]];for(let a=1;a<l.length;a++){const[i,n]=l[a-1],[c,f]=l[a];e.beam(P,i,5.03,n*r,c,5.03,f*r,.052);const v=Math.ceil((c-i)/1.8);for(let u=0;u<v;u++){const y=i+(c-i)*u/v,b=(n+(f-n)*u/v)*r;e.beam(P,y,4.19,b,y,5.07,b,.036)}}}e.box(ae,-28,1.03,0,4.23,.36,9.8);for(let r=0;r<7;r++)e.box(D,-28.6+r*.43,1.31+r*.437,0,.48,.44,7.88),e.box(_,-28.85+r*.43,1.42+r*.437,0,.06,.078,7.78);for(let r=0;r<3;r++){const l=-20+r*4.1,a=18-3.61*r,i=4.23+r*2.63,n=4.71-r*.48,c=[[l,n-.6],[l+1.6,n],[a-4,n],[a-2,n*.82],[a-.58,n*.45],[a,n*.07]];t(D,c,i,.57),t(V,c,i+.56,1.84,-1.35,-.152);const f=[[l-3.9,n-.84],[l-3.1,n+.28],[a-4,n+.27],[a-1.75,n*.83],[a-.97,n*.08]];t(_,f,i+2.33,.096),t(D,f,i+2.44,.27);for(const v of[-1,1]){for(let u=l+2;u<=a-4;u+=2.79)e.beam(P,u,i,n*v,u-1.32,i+2.39,(n-.09)*v,.104),r<2&&u<6&&e.beam(Z,u+.056,i+.9,(n+.03)*v,u+1.58,i+.9,(n+.03)*v,.129);e.beam(D,l+.1,i+.21,(n-.048)*v,l+3.35,i+2.36,(n-.14)*v,.52),e.beam(P,l-3,i,n*v,l-3,i+2.47,n*v,.09),e.beam(_,l-3,i+.41,n*v,l,i+.41,n*v,.043)}}e.box(V,-.94,12.4,0,10,.62,3.9),e.beam(P,-2,12.2,0,-3.89,16.91,0,.17),e.beam(D,-.5,12.3,0,-3.55,15.74,0,.51),e.beam(G,-5.8,15.9,0,-1.85,15.9,0,.094),e.beam(P,-3.81,16.32,0,-3.81,19.34,0,.063),e.oval(se,-3.81,19.36,0,.16,.16,.16);for(const r of[-1,1])e.beam(P,1,12.5,r*2,1,13.61,r*2,.22),e.oval(D,1,13.86,r*2,.86,.86,.86);return e.group()}function et(){const e=new $;e.oval(D,0,0,0,13.8,1.39,1.32),e.oval(V,10.38,.44,0,2.3,.55,.94);for(const o of[-1,1]){for(let l=0;l<11;l++){const a=7.55-l*1.21;e.oval(l%7===1?V:Z,a,.28,1.26*Math.sqrt(1-(a/14)**2)*o,.23,.26,.091)}e.beam(ue,-9.55,-.38,.86*o,9.7,-.31,.88*o,.11),e.oval(E,-7.62,.68,1.81*o,2.62,.71,.71),e.oval(P,-5.7,.68,1.81*o,.52,.61,.61),e.oval(V,-5.43,.68,1.81*o,.34,.52,.52);const s=new ge;s.moveTo(2.32,0),s.lineTo(-4.14,12.1*o),s.lineTo(-4.96,12.1*o),s.lineTo(-3.17,0),s.closePath();const r=new be(s,{depth:.19,bevelEnabled:!1});r.rotateX(Math.PI/2).rotateZ(-.024),e.add(D,r,0,-.31,0),e.beam(P,-4.5,-.38,o*11.9,-4.86,.72,o*12.18,.115),e.oval(o>0?se:G,-4.86,.72,o*12.18,.19,.19,.19),e.beam(D,-11.4,3.52,0,-13.4,3.52,4.83*o,.19)}const t=new ge;return t.moveTo(-13,0),t.lineTo(-13.7,4.17),t.lineTo(-12.43,4.17),t.lineTo(-8.85,0),t.closePath(),e.add(D,new be(t,{depth:.35,bevelEnabled:!1}),0,0,-.176),e.oval(se,-13.25,4.23,0,.14,.14,.14),e.group()}function tt(){const e=new $,t=M(8549736,.28,.28),o=M(14603972,.15,.56),s=M(1186081,.13,.62),r=M(25723,.24,.16);r.emissive.setRGB(.003,.131,.148);const l=M(10608617,.3,.12);l.transparent=!0,l.opacity=.16,l.depthWrite=!1,e.box(t,0,-.15,0,34.7,.71,35.5),e.box(_,0,-.57,0,34.67,.12,35.47),e.box(V,0,-.79,0,34.76,.32,35.57),e.box(ae,0,.23,0,34.6,.08,35.4);for(let i=0;i<49;i++)e.box(E,0,.28,i*.71-17.5,34.6,.011,.012);e.box(r,-13.75,.49,-4.2,7.17,.47,23.68),e.box(G,-17.39,.41,-4.2,.035,.085,23.66),e.box(G,-10.18,.714,-4.2,.095,.035,23.67),e.box(G,-13.71,.714,7.71,7.23,.034,.053),e.box(t,-9.78,.443,-4.2,.69,.43,23.77),e.box(t,-13.65,.443,8.08,7.32,.43,.76);for(let i=0;i<3;i++){const n=9.7+i*2.1;e.box(V,-12.76,.48,n,3.7,.41,1.62),e.box(o,-12.76,.76,n,3.76,.21,1.62),e.add(o,new Se(1.1,.17,1.62).rotateZ(-.36),-14.1,1.02,n)}const a=5.6;for(let i=0;i<2;i++){const n=i*a;e.box(D,6.2,5.91+n,-3.6,23.6,.489,27.56),e.box(_,6.19,5.64+n,-3.6,23.67,.099,27.61),e.box(ae,6.17,5.53+n,-3.6,23.56,.129,27.51),e.box(l,-2.73,3.1+n,-4.46,.05,5.31,25.02),e.box(l,7.05,3.1+n,8.09,20,5.33,.034),e.box(Z,10,3.08+n,-15.6,13.6,5.16,.15),e.box(Z,16.8,3.09+n,-4.12,.12,5.21,23.4);for(let c=0;c<10;c++)e.box(ue,-2.71,3.06+n,c*2.73-16.58,.152,5.21,.14),e.box(V,16.63,3.06+n,c*2.39-14.56,.153,5.21,.51),c<8&&e.box(ue,-2.77+c*2.78,3.06+n,8.08,.14,5.21,.164);for(let c=0;c<8;c++)e.oval(_,-3.94,5.43+n,8.07-c*3.17,.16,.069,.16);e.box(t,11.55,3.08+n,1.26,2.18,5.93,13.28),e.box(V,10.38,3.08+n,1.28,.16,3.58,6.38),e.box(Z,10.32,1.09+n,1.28,.09,.26,6.12),e.box(s,2.14,.57+n,1.85,2.7,.52,7.43),e.box(o,2.07,1.01+n,1.84,2.72,.49,7.43),e.box(o,.83,1.53+n,1.84,.32,.9,7.39),e.box(t,6.41,.71+n,1.38,1.93,.77,4.73);for(let c=0;c<7;c++){const f=c*.76-10.28;e.beam(P,5.8,n+5.42,f,5.8,n+3.17-Math.sin(c)*.67,f,.023),e.oval(_,5.8,n+3.13-Math.sin(c)*.67,f,.31,.31,.31)}}for(const i of[-5.4,-1.6,2.22])e.box(s,-7.68,.52,i,2.4,.34,3.31),e.box(o,-7.68,.86,i,2.36,.41,3.28),e.box(o,-6.63,1.32,i,.39,.87,3.29);return e.box(l,-17.28,.98,12.83,.109,1.39,9.76),e.box(l,0,.98,17.62,34.52,1.39,.108),e.box(P,0,1.68,17.62,34.52,.048,.11),e.box(P,-17.28,1.68,12.83,.107,.048,9.76),e.group()}function ot(){const e=new $;e.box(E,0,4.48,-130,17.8,1.02,720);for(const t of[-1,1]){e.box(J,8.63*t,5.23,-130,.54,.61,718),e.box(_,8.31*t,5.49,-130,.048,.086,718),e.box(P,8.61*t,6.03,-130,.14,.095,718),e.box(G,8.85*t,4.09,-130,.087,.073,718),e.box(D,7.91*t,5.012,-130,.143,.015,716);for(let o=0;o<133;o++){const s=196-o*4.5;e.box(P,8.61*t,5.82,s,.149,.62,.144),e.box(D,4.01*t,5.012,s,.117,.015,2.18)}for(let o=0;o<17;o++){const s=177-31.5*o;e.box(J,6.5*t,1.5,s,1.92,5.18,2.89),!(t===1&&s<106&&s>48)&&(e.beam(E,8.59*t,5.2,s,8.58*t,12.05,s,.12),e.beam(E,8.58*t,12.05,s,5.76*t,12.63,s,.12),e.beam(_,6.87*t,12.25,s,5.74*t,12.51,s,.104))}}return e.box(_,0,5.012,-130,.09,.015,716),e.box(J,379,.26,-174,250,1.94,820),e.box(_,253.93,.85,-174,.12,.19,820),e.box(J,-134,.26,-174,215,1.94,820),e.box(G,-26.47,1.11,-174,.12,.097,820),e.box(J,0,.26,-585,570,1.94,180),e.box(_,0,.81,-494.95,570,.17,.12),e.group()}const J=M(3420215,.24,.62);function nt(e){const t=new He(new ie(2300,2300),{multisample:0,textureWidth:720,textureHeight:448,clipBias:3e-5,shader:{uniforms:{textureMatrix:{value:null},tDiffuse:{value:null},color:{value:null}},vertexShader:`
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vWorld;
      void main(){
        vUv=textureMatrix*vec4(position,1.);
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,fragmentShader:`
      uniform sampler2D tDiffuse, uNoise;
      uniform float uWind;
      varying vec4 vUv;
      varying vec3 vWorld;
      void main(){
        vec2 st=vUv.xy/vUv.w;
        vec2 p=vWorld.xz;
        vec3 eye=normalize(cameraPosition-vWorld);
        float frost=1.-smoothstep(.02,.69,eye.y);
        vec3 col;
        if(vWorld.y>2.){
          vec3 n=texture2D(uNoise,p*.18).rgb;
          float lamp=exp(-abs(sin((p.y-177.)*.09973))*3.3);
          float coverage=texture2D(uNoise,p*.056).r;
          vec2 offset=(n.rg-.5)*.011+(n.b-.5)*.031;
          vec3 reflected=texture2D(tDiffuse,st+offset).rgb;
          float intensity=.036+.09*frost+.28*smoothstep(.24,.84,coverage);
          col = vec3(.005,.009,.017)+(.2+.7*n.b)*reflected*intensity;
          col +=.054*lamp*vec3(1.,.5,.21)*(.2+.84*n.b);
          col += (vec3(.013,.019,.034)+vec3(.067,.034,.004)*exp(-abs(8.7-abs(p.x))))*n.b;
        }else{
          vec2 swell=vec2(p.x*.067,p.y*.199);
          float a=texture2D(uNoise,swell+vec2(uWind*.014,uWind*.043)).r;
          float b=texture2D(uNoise,swell*.32+vec2(-uWind*.006,-uWind*.017)).r;
          float c=texture2D(uNoise,p*.47+vec2(-uWind*.026,uWind*.021)).r;
          vec2 wave=(vec2(a-.5,b-.5)*vec2(.016,.124)+vec2(c-.5)*vec2(.009,.057))*(.42+.65*frost);
          vec3 blur = texture2D(tDiffuse, st+wave).rgb*.45 + texture2D(tDiffuse, st+wave*.74+vec2(.001,.004)).rgb*.31 + texture2D(tDiffuse, st+wave*1.31-vec2(.002,.005)).rgb*.24;
          col = vec3(.001,.009,.014)*(.3+a*1.6) + (.099+.42*frost)*blur;
          col += vec3(.019,.068,.089)*a*a*c;
        }
        gl_FragColor=vec4(col,1.);
      `+re+"}"}}),o=t.material;return o.uniforms.uWind=e.uWind,o.uniforms.uNoise=e.uNoise,t.rotation.x=-Math.PI/2,t}function at(){const e=new ve,t=new ve,o=M(13471833,.63,.186),s=M(4477025,.55,.19),r=M(462614,.61,.18),l=M(1645086,.31,.34);return Qe().then(a=>{a.updateMatrixWorld(!0);const i=new $;a.traverse(f=>{if(!(f instanceof k)||f.name.startsWith("Interior"))return;const v=f.geometry.clone().applyMatrix4(f.matrixWorld);for(const b of Object.keys(v.attributes))b!=="normal"&&b!=="position"&&v.deleteAttribute(b);const u=f.material.name,y=u.startsWith("Paint 1")?o:u==="Glass"?r:u==="Headlight"?G:u==="Brakelight"?se:u==="Mirror"||u.startsWith("Rim")?P:l;i.add(y,v)});const n=i.group();n.rotation.y=Math.PI,e.add(n);const c=n.clone();for(const f of c.children)f instanceof k&&f.material===o&&(f.material=s);t.add(c)}).catch(()=>{}),{lead:e,second:t}}function st(e,t){const o=nt(t),s=new k(new ie(2600,2600),M(604485,.72,.22));s.position.y=-.14,s.rotation.x=-Math.PI/2;const r=tt(),l=ot(),a=$e(),i=et(),{lead:n,second:c}=at(),f=new Te(13033727,6649725,.51),v=new he(12902143,1.49);v.position.set(-34,23,26);const u=new he(16761985,2.27);u.position.set(28,17,-35);const y=new xe(16759667,147,33,2);y.position.set(135,88,-74);const b=new xe(16684614,83,24,2);e.add(s,o,l,r,a,i,n,c,f,v,u,y,b),r.position.set(135,84,-74),a.position.set(62,0,35),a.rotation.y=-.36;let p=-1;return(d,m,x)=>{if(x!==p){p=x;const h=[256,520,768][x]??520;o.getRenderTarget().setSize(h,Math.ceil(h*.59))}const W=d<.218;o.scale.x=W?16.84/2300:1,o.position.y=W?5.002:0,a.position.y=Math.sin(m*1.28)*.11,a.rotation.x=Math.sin(m*.68)*.015,a.rotation.z=Math.sin(m*.9)*.005,i.position.set(129+(d-.835)*617,108+36*(d-.76),-125-64*(d-.83)),i.rotation.set(-.17,.14,.076),i.visible=d>.6,i.scale.setScalar(1.19),n.visible=c.visible=d<.34,n.position.set(-1.88,5.025,147.3-d*311),c.position.set(2.1,5.026,128.35-d*276),b.position.set(-3.78,9.14,147.38-d*311),b.intensity=75+35*Math.sin(d*65)}}const B=pe.smoothstep;function fe(...e){const t=new qe(e.map(o=>new de(...o)),!1,"catmullrom",.42);return o=>t.getPoint(pe.clamp(o,0,1))}function Ne(e,t,o){e.aspect=t.w/t.h,e.fov=o+25*Math.max(0,1.37-e.aspect),e.updateProjectionMatrix()}const rt=()=>{const e=new De,t=new Re(55,1,.45,3950),o=Ue(!0);Ae(e,o),_e(e,o);const s=new k(new ie(2900,2800),new Pe({color:6501161}));s.rotation.x=-Math.PI/2,e.add(s),Ye(e,o),Ke(e,o);const r=fe([0,18,270],[5,139,176],[-7,292,66],[2,426,-10],[17,486,-82],[26,513,-164]);return{scene:e,camera:t,update(l){const{p:a,x:i,y:n,reduced:c}=l,f=c?0:l.t;o.uWind.value=f;const v=B(a,.22,.85);o.uRise.value=v,o.uSun.value.set(.108,-.114+.17*v,-1).normalize(),t.position.copy(r(a)),t.position.x+=8*i,t.position.y+=5*n;const u=.31-.283*B(a,.025,.55)+.155*B(a,.5,.89);t.rotation.set(u+n*.038,.14*Math.sin(a*6.28)*(1-a)-.076*i,.058*Math.sin(a*7)*(1-a),"YXZ"),Ne(t,l,56-10*v)}}},ct=({env:e})=>{const t=new De,o=new Re(55,1,.16,3950);t.environment=e,t.environmentIntensity=.26;const s=Ue(!1);Ae(t,s),_e(t,s);const r=st(t,s),l=fe([-2,6.04,154],[-.6,6.4,123],[5.1,9.25,95],[14,7.7,71],[31,6.4,67],[59,9.1,65],[88,26,44],[102,56,3],[110,85,-40],[117,87,-53],[121,89,-73]),a=fe([-.64,6.82,145],[-1.19,6.68,113],[9,9.65,82],[54,9.6,36],[62,9.2,37],[67,9.68,34],[100,22,-16],[126,78,-69],[130,87,-69],[127,89,-78],[126,91,-107]);return{scene:t,camera:o,update(i){const{p:n,x:c,y:f,reduced:v}=i,u=v?0:i.t;s.uWind.value=u,o.position.copy(l(n)),r(n,u,i.quality);const y=B(n,.12,.21),b=(1-B(i.w/i.h,.48,1.38))*B(n,.207,.32)*(1-B(n,.41,.58));o.position.z+=b*43,o.position.y+=b*5,o.position.x+=c*(.63+1.2*y),o.position.y+=f*(.18+.93*y);const p=a(n);p.y+=f*(.8+2*y)+.12*Math.sin(u*.54),p.x+=c*(1.34+3*y),o.lookAt(p),Ne(o,i,54-8*B(n,.21,.37)+10*B(n,.49,.72))}}};export{rt as ascent,ct as default};
