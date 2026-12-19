import{c as X}from"./index-XwkbTGEb.js";import{e as ke,f as De,I as Y,q as Fe,r as Ce,g as J,V as Q,i as K,M as de,P as $e,S as j,w as _e,a5 as Ae,z as pe,aM as Le,B as je,c as Ge,d as Ee,A as Ie,a7 as Re}from"./three-CUFhGlBf.js";import"./motion-BiKpgMyt.js";const d=11,b=.118,D=7.2,A=1.56,L=6.1,k=2*Math.PI,{sin:u,cos:y,max:M,min:he,exp:He}=Math,Oe=o=>he(1,M(0,o)),z=o=>(o=Oe(o),o*o*(3-2*o));function Ve(){const n=document.createElement("canvas");n.width=n.height=768;const e=n.getContext("2d",{willReadFrequently:!0});e.fillStyle="#444",e.fillRect(0,0,768,768),e.translate(768/2,768/2);const s=(t,r,c)=>{e.beginPath(),e.lineWidth=r,e.strokeStyle=c,e.arc(0,0,t,0,k),e.stroke()};s(367,14,"#aaaaaa"),s(352,3,"#111"),s(342,3,"#eee"),s(329,6,"#222"),s(245,3,"#bbb"),s(236,5,"#161616"),s(227,3,"#bbb");for(let t=0;t<160;t++)e.rotate(k/160),e.fillStyle="#ccc",e.beginPath(),e.arc(0,331,4,0,k),e.fill();for(let t=0;t<120;t++)e.rotate(k/120),e.fillStyle="#777",e.fillRect(-1.5,-219,3,t%3===0?52:40);const v=(t,r,c,m)=>{e.save(),e.fillStyle="#ddd",e.textAlign="center",e.textBaseline="middle",e.font="bold "+m+"px Georgia, serif",e.rotate(-c/2);for(const p of t)e.fillText(p,0,-r),e.rotate(c/(t.length-1));e.restore()};v("THE WEALTH EFFECT",285,2.63,49),v("FINE GOLD   •   999.9",-286,-2.46,48),e.rotate(-Math.PI);for(const t of[-1,1]){e.fillStyle="#fff",e.beginPath();for(let r=0;r<10;r++){const c=k*r/10,m=r%2===0?20:8;e.lineTo(t*285+u(c)*m,-y(c)*m)}e.fill()}e.font="bold 377px Georgia, serif",e.textAlign="center",e.lineWidth=16,e.strokeStyle="#171717",e.strokeText("$",0,118),e.fillStyle="#eee",e.fillText("$",0,118),e.filter="blur(1.45px)",e.drawImage(n,-768/2,-768/2);const l=e.getImageData(0,0,768,768),i=l.data.slice();for(let t=0;t<i.length;t+=4){const r=i[t-8]??i[t],c=i[t+8]??i[t],m=i[t-768*8]??i[t],p=i[t+768*8]??i[t];l.data[t]=128+.61*(r-c),l.data[t+1]=128+.61*(m-p),l.data[t+2]=i[t]}e.putImageData(l,0,0);const P=new _e(n);return P.anisotropy=4,P}function me(o){const n=[],e=b*.5,s=o>=2?[[0,4],[.454,4],[.47,0],[.492,0],[.505,12],[.505,16]]:[[0,0],[.492,0],[.505,14]];for(const[v,l]of s)n.push(new Q(v,l*.001-e));return n.push(...n.slice().reverse().map(({x:v,y:l})=>new Q(v,-l))),new Ae(n,[26,42,72,160][o])}const Z=`
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3,p3.yzx + 33.33);
  return fract((p3.x + p3.y)*p3.z);
}`,G=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;function fe(o,n,e){return new j({uniforms:{uEnv:{value:o},uDie:{value:n},uMirror:{value:e?-1:1},uTime:{value:0}},side:e?pe:Le,vertexShader:`
      uniform float uMirror;
      varying vec3 vP, vLocal, vN, vT, vB;
      varying float vRim;
      void main() {
        mat4 m = modelMatrix * instanceMatrix;
        vP = (m*vec4(position,1.)).xyz;
        vLocal = position;
        vN = mat3(m)*normal;
        vT = m[0].xyz; vB = m[2].xyz;
        vRim = uv.x;
        gl_Position = projectionMatrix*viewMatrix*vec4(vP.x,uMirror*vP.y,vP.z,1.);
      }
    `,fragmentShader:`
      uniform sampler2D uEnv, uDie;
      uniform float uMirror, uTime;
      varying vec3 vP, vLocal, vN, vT, vB;
      varying float vRim;
      ${Z}
      float strip(float coord,float width) {return exp(-coord*coord/width);}
      void main() {
        vec3 v=normalize(cameraPosition*vec3(1.,uMirror,1.)-vP);
        vec3 n=normalize(vN);
        float r=length(vLocal.xz);
        vec3 stamp=texture2D(uDie, vLocal.xz*vec2(1.,-1.)+.5).rgb;
        float face=1.-smoothstep(.463,.475,r);
        vec3 relief=normalize(vT)*(stamp.r-.502)+normalize(vB)*(stamp.g-.502);
        float y=abs(vLocal.y);
        float edge=(1.-smoothstep(.039,.047,y))*(1.-face);
        float a=vRim*804.248;
        float reeding=edge*(1.-smoothstep(.7,7.,fwidth(a)));
        vec3 tangent=normalize(vT*vLocal.z-vB*vLocal.x+vec3(.00001));
        n=normalize(n+.93*face*relief+.32*reeding*tangent*cos(a));
        vec3 ray=reflect(-v,n);
        vec2 uv=vec2(atan(ray.z,ray.x)*.15915494+.5,asin(clamp(ray.y,-1.,1.))*.31830989+.5);
        vec3 env=min(texture2D(uEnv,uv).rgb,vec3(4.));
        float grain=hash(gl_FragCoord.xy);
        float gleam=sin(.65*uTime)*.4;
        float softbox=strip(ray.x-.58+vP.x*.048-gleam,.061)*1.15
          +strip(ray.x+.67+gleam,.003)*1.65
          +strip(ray.x+.82,.035)*.66
          +strip(ray.y-.48,.006)*.64
          +strip(ray.y+.43+gleam*.27,.0014)*.84;
        float key=pow(max(0.,dot(ray,normalize(vec3(.48,1.,-.7)))),20.);
        float light=softbox+key*3.5+.15+.21*max(n.y,0.);
        vec3 metal=vec3(1.,.525,.117);
        float rim=smoothstep(.040,.052,y)*(1.-face);
        vec3 color=metal*(.92*light+env*.64);
        color+=rim * vec3(.33,.185,.062);
        color*=1.-.48*edge+.15*reeding*sin(a);
        float streak=1.3*smoothstep(.30,.6,abs(vLocal.x+vLocal.z*.65));
        color*=1.+face*((stamp.b-.38)*1.39+.43*streak);
        color*=.85+.15*strip(vP.y-.42,.08);
        color*=.59+.4*smoothstep(0.,1.,vP.y);
        color*=.96+.08*grain;
        if(uMirror<0.) {
          color*=vec3(.38,.31,.25)*exp(-1.22*vP.y)*(.56+.44*grain);
        }
        gl_FragColor = vec4(color,1.);
        ${G}
      }
    `})}function We(){const o=new de(new Re(120,32,16),new j({side:pe,depthWrite:!1,vertexShader:`
      varying vec3 vP;
      void main(){
        vP=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,fragmentShader:`
      varying vec3 vP;
      ${Z}
      void main(){
        vec3 dir=normalize(vP-cameraPosition);
        vec3 key=normalize(vec3(.42,.245,-1.));
        float d=max(0.,dot(dir,key));
        float shaft=dir.x-.5*dir.y;
        float band=.79+.17*cos(30.*shaft)+.04*sin(174.*shaft);
        vec3 col=vec3(.004,.004,.006);
        col+=vec3(.15,.081,.024)*pow(d,10.)*band;
        col+=vec3(.37,.205,.068)*pow(d,93.);
        col+=vec3(.009,.014,.015)*smoothstep(.5,.98,-dir.z);
        col*=smoothstep(-.3,.0,dir.y)*.9+.1;
        col*=.95+.1*hash(gl_FragCoord.xy);
        gl_FragColor=vec4(col,1.);
        ${G}
      }
    `}));return o.renderOrder=-5,o}function qe(){const o=new de(new $e(95,95),new j({transparent:!0,depthWrite:!1,uniforms:{uTime:{value:0}},vertexShader:`
      varying vec3 vP;
      void main(){
        vP=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
      }
    `,fragmentShader:`
      varying vec3 vP;
      uniform float uTime;
      ${Z}
      float line(float w, float x) {
        return 1.-smoothstep(.0,w+fwidth(x),abs(x));
      }
      void main() {
        vec2 p=vP.xz+vec2(0.,${L});
        float r=length(p);
        float a=atan(p.x,p.y);
        float sector=1.-smoothstep(.82,1.35,abs(a));
        float grain=hash(vP.xz*vec2(70.,190.));
        float etching=0.;
        etching+=.14*line(.012,r-6.48);
        etching+=.43*line(.016,r-6.38);
        etching+=.23*line(.009,r-7.97);
        etching+=.58*line(.015,r-8.53);
        etching+=.08*line(.013,r-8.68);
        etching+=.07*line(.011,r-9.5);
        float scale=a*${10/A};
        float ticks = .47*line(.011,fract(scale+.5)-.5)*line(.30,r-8.18);
        ticks+=.23*line(.04,fract(10.*scale+.5)-.5)*line(.14,r-8.2);
        float pools=1.-smoothstep(.0,1.6,abs(r-7.2));
        float gloss=sin(6.*a+uTime*.31);
        vec3 color=vec3(1.,.57,.19)*sector*(etching+ticks)*(.68+.58*gloss);
        color+=vec3(.11,.051,.009)*pools*(.85+.7*gloss);
        color+=vec3(.01,.01,.011)*(1.-smoothstep(6.,22.,r));
        color*=.76+.43*grain;
        float shadow=1.-smoothstep(.45,.75,length(vec2(fract(scale+.5)-.5,r-7.2)));
        shadow*=1.-smoothstep(5.1,5.6,abs(scale));
        float fade=smoothstep(10.,27.,r);
        gl_FragColor=vec4(color*(1.-shadow),.55+.42*shadow-.55*fade);
        ${G}
      }
    `}));return o.rotation.x=-Math.PI/2,o.renderOrder=-2,o}function Ne(o){const n=new je,e=28e3,s=new Float32Array(e*3);let v=69420;for(let i=0;i<s.length;i++)v=v*16807%2147483647,s[i]=v/2147483647;n.setAttribute("position",new Ge(s,3));const l=new Ee(n,new j({transparent:!0,depthWrite:!1,blending:Ie,uniforms:{uHeights:{value:o},uTime:{value:0},uSpan:{value:1},uDensity:{value:1},uFocus:{value:16}},vertexShader:`
      uniform float uHeights[${d}],uTime,uSpan,uDensity,uFocus;
      varying float vBrightness,vBlur,vSeed;
      float height(float s) {
        float progress=clamp(s*10.,0.,9.9999);
        int index=int(progress);
        return mix(uHeights[index],uHeights[index+1],fract(progress));
      }
      void main(){
        float speed=.085+.06*position.z;
        float u=fract(position.x+uTime*speed);
        float seed=position.z;
        float a=(u-.5)*${A};
        float phi=position.y*6.283185;
        float r=${D};
        float z0=${L};
        float helix=seed*2.8+u*19.-uTime*1.37;
        float radius=.05+.57*pow(seed,3.);
        float shiver=.27*sin(helix+phi*.2);
        float elevation=.89+.35*sin(u*9.+uTime*.7)+radius*cos(phi)+shiver;
        float outwards=radius*sin(phi)+.43*cos(helix);
        float bright=1.5;
        float size=1.4+2.8*seed;
        if(seed>.68 && seed<.82) {
          float strand=step(.755,seed)*3.14159;
          elevation=.74+.78*sin(u*10.-uTime*.94+strand)+.09*cos(phi);
          outwards=.74*cos(u*10.-uTime*.94+strand)+.09*sin(phi);
          bright=1.7;
        }
        vec3 pos=vec3((r+outwards)*sin(a),height(u)+elevation,(r+outwards)*cos(a)-z0);
        float gate=1.-smoothstep(uSpan-.015,uSpan+.06,u);
        gate*=smoothstep(0.,.11,u)*(1.-smoothstep(.91,1.,u));
        if(seed>.865 && seed<=.935) {
          size=17.+9.*position.y;
          bright=.13;
        }
        if(seed>.935) {
          pos=vec3(position.x*36.-18.,mod(position.y*16.+.11*uTime,16.),(seed-.935)*320.-11.);
          gate=1.;
          bright=.47;
          size=1.2+6.*position.y*position.y;
        }
        vec4 mvPos=modelViewMatrix*vec4(pos,1.);
        float depth=max(-mvPos.z,1.);
        float blur=clamp(abs(depth-uFocus)*.18-.22,0.,2.);
        float flash=pow(.5+.5*sin(phi*48.+uTime*3.),14.);
        gl_Position=projectionMatrix*mvPos;
        gl_PointSize=clamp((size+3.*flash+6.*blur)*uDensity*15./depth,1.,64.);
        vBrightness=gate*bright*(.48+2.3*flash)*smoothstep(1.,6.,depth)/pow(1.+blur,2.);
        vBlur=blur;
        vSeed=seed;
      }
    `,fragmentShader:`
      varying float vBrightness,vBlur,vSeed;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float spot=mix(exp(-5.*r*r),.62*(1.-smoothstep(.35,1.,r)),smoothstep(.0,1.,vBlur));
        vec3 gold=mix(vec3(1.,.285,.032),vec3(1.,.72,.24),vSeed);
        gl_FragColor=vec4(gold*max(1.,vBrightness),min(1.,vBrightness)*spot);
        ${G}
      }
    `}));return l.frustumCulled=!1,l}const Je=({env:o,renderer:n})=>{const e=new ke,s=new De(33,1,.05,200),v=qe(),l=Ve(),i=[0,1,2].map(me),P=i[2],t=new Y(P,fe(o,l,!1),d*128),r=new Y(P,fe(o,l,!0),d*128),c=new Y(me(3),t.material,1);c.frustumCulled=t.frustumCulled=r.frustumCulled=!1,t.instanceMatrix.setUsage(Fe),r.instanceMatrix=t.instanceMatrix;const m=new Float32Array(d),p=new Float32Array(d),E=Ne(p),f=new Ce,ee=new J,I=new J,R=new J,ge=new Q;let F=0,te=!0;return e.add(We(),v,t,r,E,c),{scene:e,camera:s,update(a){const C=a.state,x=a.reduced?0:a.t,S=a.reduced?.32:a.p,H=a.w/a.h,h=z((S+.025)/.339),oe=X(C),ae=1.35+1.8*Math.log10(1+oe/1e3),O=te||a.reduced||a.show?1:1-He(-a.dt*9);F+=(ae-F)*O;let se=0;for(let g=0;g<d;g++){const q=g/(d-1),N=q*C.years,le=Math.floor(N),Me=K.lerp(X(C,le),X(C,Math.ceil(N)),N-le),ce=M(1,Math.round(ae*Me/(b*M(1,oe))));p[g]+=(ce*b-p[g])*O;const Pe=ce*b*z((h-q*.85)/.15);m[g]+=(Pe-m[g])*O;const ve=(q-.5)*A,ue=m[g]/b-2e-5,Se=D*u(ve),Te=D*y(ve)-L;for(let B=0;B<Math.ceil(ue);B++){const Be=z(ue-B),U=23.52*g+B*345.7,_=1-Be;f.position.set(Se+.019*u(U),b*(B+.5)+.47*_,Te+.019*y(U)),f.rotation.set(_*.66,.27*u(U),_*.43),f.scale.setScalar(M(.001,1-_**3)),f.updateMatrix(),t.setMatrixAt(se++,f.matrix)}}const ie=(h-.5)*A,xe=z((h-.2)/.6),V=he(d-2,Math.floor(h*(d-1))),ye=K.lerp(p[V],p[V+1],h*(d-1)-V);I.set(D*u(ie),ye+1.36+.11*u(x*1.43),D*y(ie)-L),f.position.copy(I),f.scale.setScalar(1.87-.15*xe),f.rotation.set(1.13+.19*u(x*.5),.18*y(x*.66),-.08+.38*u(x*.65)),f.updateMatrix(),c.setMatrixAt(0,f.matrix),c.instanceMatrix.needsUpdate=!0,t.geometry=i[a.quality],r.geometry=i[0],t.count=r.count=se,t.instanceMatrix.needsUpdate=!0,t.material.uniforms.uTime.value=r.material.uniforms.uTime.value=x,v.material.uniforms.uTime.value=x;const $=E.material.uniforms;$.uTime.value=x,$.uSpan.value=h,$.uDensity.value=n.getDrawingBufferSize(ge).y/960,E.geometry.setDrawRange(0,[1e4,19e3,28e3][a.quality]),r.visible=a.quality>0;const T=H<.95,we=T?0:.122-.02*z((S-.38)/.37),ze=T?.142:0,re=z((S-.71)/.28),W=a.reduced?.18:.13+.22*S+.035*a.y,ne=a.reduced?0:-.41+.83*S+.135*a.x+.04*u(x*.23),be=M(1,(F+2.1)/8.3);let w=M((T?30:19.6)*be,(T?22:33)/H);w*=.53+.47*h,ee.set(-4.7*(1-h),1.25+h*(F*.5-.47),0),R.copy(ee).lerp(I,re),w=K.lerp(w,T?8.5:4.6,re),s.position.set(w*u(ne)*y(W),w*u(W),w*y(ne)*y(W)).add(R),s.aspect=H,s.setViewOffset(a.w,a.h,-a.w*we,a.h*ze,a.w,a.h),s.lookAt(R),s.updateProjectionMatrix(),$.uFocus.value=w,te=!1}}};export{Je as default};
