import{a as Q,d as R}from"./index-CySLo4R_.js";import{e as T,f as V,P as $,S as N,h as ee,I as ae,q as te,r as oe,B as ie,c as ne,d as se,A as re,i as le}from"./three-CUFhGlBf.js";import"./motion-BiKpgMyt.js";const pe=({front:O,back:X})=>{const p=new T,a=new V(51,1,.05,58),b=486,Y=new $(1.92,.8,16,6),d=Q(p),h=R(p,3200,16,11);d.storm.value=1;let D=42;const t=()=>(D=D*16807%2147483647)/2147483647,Z=Array.from({length:b},(l,_)=>({x:(t()-.5)*33,y:(t()-.5)*22,z:t()*31-22,vx:0,vy:0,vz:0,scale:.62+t()*.58,spin:(t()-.5)*1.8,phase:_*5.674,tilt:t()*Math.PI,ang:0,omega:0})),w=new N({side:ee,uniforms:{front:{value:O},back:{value:X},time:{value:0},change:{value:0}},vertexShader:`
      varying vec2 vUv;
      varying vec3 vWorld;
      varying float depth,id;
      uniform float time,change;
      void main(){
        id=float(gl_InstanceID); vUv=uv; vec3 p=position;
        float a=time*2.5+id*131.8;
        p.z+=.139*sin(p.x*3.75+a)+.16*p.x*p.y*cos(a*1.12);
        p.y+=.054*cos(p.x*4.2+a);
        p.x*=1.-change*.85;
        p.y*=1.+change*2.6;
        vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);
        vWorld=w.xyz;
        vec4 v=viewMatrix*w;
        depth=-v.z;gl_Position=projectionMatrix*v;
      }`,fragmentShader:`
      varying vec2 vUv;
      varying vec3 vWorld;
      varying float depth,id;
      uniform sampler2D front,back;
      uniform float time,change;
      void main(){
        vec2 uv=vUv;
        float blur=max(0.,.68*abs(depth-7.)-1.2);
        float bias=min(4.,blur*(depth<7.?1.35:.18));
        vec3 albedo=gl_FrontFacing?texture2D(front,uv,bias).rgb:texture2D(back,vec2(1.-uv.x,uv.y),bias).rgb;
        vec3 normal=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
        vec3 key=normalize(vec3(4.,9.,4.)+cameraPosition-vWorld);
        float rim=pow(1.-abs(normal.z),2.);
        float beam=clamp(exp(-.032*pow(abs(vWorld.x-vWorld.y*.48),2.)),.1,1.);
        float l=(.28+.69*max(dot(key,normal),0.))*(.12+beam*1.37);
        vec3 col=vec3(.012,.017,.013)+albedo*(l*vec3(1.,.84,.56)+vec3(.05,.06,.05));
        col+=vec3(.136,.093,.05)*rim*beam;
        float edge=min(min(uv.x,1.-uv.x)*2.38,min(uv.y,1.-uv.y));
        col+=vec3(1.,.76,.44)*(.4+l)*exp(-edge*119.);
        vec3 data=mix(vec3(.028,1.7,.98),vec3(2.,.08,.06),step(.67,fract(id*.31)));
        col=mix(col, data*(.45+.55*sin(uv.y*16.+time+id)),change);
        col=mix(vec3(.012,.015,.013),col,exp(-.0016*depth*depth));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}),i=new ae(Y,w,b);i.frustumCulled=!1,i.instanceMatrix.setUsage(te),p.add(i);const u=new oe,U=new ie,P=new Float32Array(12e3);for(let l=0;l<P.length;l++)P[l]=t();U.setAttribute("position",new ne(P,3));const f=new se(U,new N({uniforms:{p:{value:0},time:{value:0}},blending:re,transparent:!0,depthWrite:!1,vertexShader:`
      uniform float p,time;
      varying vec3 c;
      void main(){
        float z=fract(position.z+time*.06+p*.84);
        float a=position.x*6.283185+z*1.8;
        vec3 pos=vec3(cos(a),sin(a),0.)*(1.4+position.y*9.);
        pos.z=-(1.-z)*27.;
        gl_Position=projectionMatrix*vec4(pos,1.);
        gl_PointSize=1.+5.*z*z*z;
        c=mix(vec3(.02,1.,.61),vec3(1.,.48,.12),step(position.y,.49))*z*z*p;
      }`,fragmentShader:"varying vec3 c;void main(){gl_FragColor=vec4(c,1.-smoothstep(.15,.5,length(gl_PointCoord-.5)));}"}));f.frustumCulled=!1,p.add(f);let F=0,k=0,C=!1;const j=le.smoothstep;return{scene:p,camera:a,update({w:l,h:_,p:n,t:s,dt:E,x:c,y:g,down:I,quality:H,reduced:B}){const S=l/_,r=j(n,.68,.985),o=B?0:Math.min(E,.05);a.aspect=S,a.updateProjectionMatrix(),a.position.set(c*.66+Math.sin(n*8)*.58,.47*g-n*1.9,9.6-n*17),a.lookAt(.75*Math.sin(n*7)+.33*c,-n*1.6,-18),a.rotateZ(.12*Math.sin(n*6.28));const G=c-F,q=g-k;F=c,k=g,i.count=H===0?304:b;for(let x=0;x<i.count;x++){const e=Z[x],v=e.phase+s*1.86,m=a.position.z-e.z,J=1.26+.71*Math.cos(v*1.21),W=e.x-a.position.x-c*m*.48*S,A=e.y-a.position.y-g*m*.48;if(m>0&&m<23&&!B){const L=W*W+A*A,z=Math.exp(-L*.112)*Math.exp(-Math.abs(m-6)*.071),M=I?C?o*14:6.3:0;e.vx+=(W*M+12*G)*z,e.vy+=(A*M+12*q)*z,e.vz-=M*z,e.omega+=(q*4+G*5+M*.65)*z}e.vy+=(-3.75-e.vy*Math.abs(e.vy)*J)*o,e.vx+=(2.2*Math.sin(v)+.53*Math.cos(s*.66+e.y*.32)-1.28*e.vx)*o,e.vz+=(1.74*Math.cos(v*.84)-1.15*e.vz)*o,e.x+=e.vx*o,e.y+=e.vy*o,e.z+=e.vz*o,e.ang+=e.omega*o,e.omega*=Math.exp(-o*1.7),e.y<-12&&(e.y+=22,e.x=33*(t()-.5),e.z=t()*31-22);const y=1-r,K=Math.sin(v*.54)*.41;u.position.set((e.x+K)*y+Math.round(e.x)*r,e.y+1.7*r,e.z),u.rotation.set((Math.sin(v)*.86+e.tilt*.22+e.ang)*y,(e.spin*s*.74+e.tilt)*y,(.46*Math.sin(v*.88)+e.tilt*.46-.76)*y),u.scale.setScalar(e.scale*j(m,.28,1.63)),u.updateMatrix(),i.setMatrixAt(x,u.matrix)}i.instanceMatrix.needsUpdate=!0,C=I,w.uniforms.time.value=s,w.uniforms.change.value=r,d.aspect.value=S,d.intensity.value=1.2-r,d.spot.value.set(.51+c*.08,.54),d.time.value=s,h.uniforms.time.value=s,h.cloud.position.z=a.position.z-10,h.uniforms.size.value=1.28,h.uniforms.alpha.value=.74,f.material.uniforms.p.value=r,f.material.uniforms.time.value=s,f.visible=r>0}}};export{pe as default};
