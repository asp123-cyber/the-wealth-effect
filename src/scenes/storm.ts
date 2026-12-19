import * as T from 'three'
import {air,dust} from './atmosphere'
import type { Factory } from '../types'

const storm: Factory = ({front,back}) => {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,1,.05,58)
  const N=486, geo=new T.PlaneGeometry(1.92,.8,16,6)
  const bg=air(scene), mist=dust(scene,3200,16,11)
  bg.storm.value=1
  let seed=42
  const rand=()=>(seed=seed*16807%2147483647)/2147483647
  const bills=Array.from({length:N},(_,i)=>({
    x:(rand()-.5)*33,y:(rand()-.5)*22,z:rand()*31-22, vx:0,vy:0,vz:0,
    scale:.62+rand()*.58,spin:(rand()-.5)*1.8,phase:i*5.674, tilt:rand()*Math.PI,
    ang:0, omega:0
  }))
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{front:{value:front},back:{value:back},time:{value:0},change:{value:0}},
    vertexShader:`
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
      }`,
    fragmentShader:`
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
      }`
  })
  const batch=new T.InstancedMesh(geo,mat,N)
  batch.frustumCulled=false; batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(batch)
  const tr=new T.Object3D()
  const streamGeo=new T.BufferGeometry(),pts=new Float32Array(12000)
  for(let j=0;j<pts.length;j++)pts[j]=rand()
  streamGeo.setAttribute('position',new T.BufferAttribute(pts,3))
  const stream=new T.Points(streamGeo,new T.ShaderMaterial({
    uniforms:{p:{value:0},time:{value:0}},blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`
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
      }`,
    fragmentShader:`varying vec3 c;void main(){gl_FragColor=vec4(c,1.-smoothstep(.15,.5,length(gl_PointCoord-.5)));}`
  }))
  stream.frustumCulled=false; scene.add(stream)
  let prevX=0,prevY=0,hold=false
  const smooth=T.MathUtils.smoothstep
  return {scene,camera,update({w,h,p,t,dt,x,y,down,quality,reduced}){
    const a=w/h, change=smooth(p,.68,.985), step=reduced?0:Math.min(dt,.05)
    camera.aspect=a; camera.updateProjectionMatrix()
    camera.position.set(x*.66+Math.sin(p*8)*.58, .47*y-p*1.9,9.6-p*17)
    camera.lookAt(.75*Math.sin(p*7)+.33*x,-p*1.6,-18)
    camera.rotateZ(.12*Math.sin(p*6.28))
    const dx=x-prevX,dy=y-prevY
    prevX=x;prevY=y
    batch.count=quality===0?304:N
    for(let i=0;i<batch.count;i++){
      const b=bills[i],ph=b.phase+t*1.86, depth=camera.position.z-b.z
      // Semi-implicit Euler integrator, quadratic drag varies with projected area.
      const drag=1.26+.71*Math.cos(ph*1.21)
      const rx=b.x-camera.position.x-x*depth*.48*a,ry=b.y-camera.position.y-y*depth*.48
      if(depth>0 && depth<23 && !reduced){
        const r2=rx*rx+ry*ry, force=Math.exp(-r2*.112)*Math.exp(-Math.abs(depth-6)*.071)
        const impulse=down?(hold?step*14:6.3):0
        b.vx+=(rx*impulse+12*dx)*force
        b.vy+=(ry*impulse+12*dy)*force
        b.vz-=impulse*force
        b.omega+=(dy*4+dx*5+impulse*.65)*force
      }
      b.vy+=(-3.75-b.vy*Math.abs(b.vy)*drag)*step
      b.vx+=(2.2*Math.sin(ph)+.53*Math.cos(t*.66+b.y*.32)-1.28*b.vx)*step
      b.vz+=(1.74*Math.cos(ph*.84)-1.15*b.vz)*step
      b.x+=b.vx*step; b.y+=b.vy*step; b.z+=b.vz*step; b.ang+=b.omega*step;b.omega*=Math.exp(-step*1.7)
      if(b.y < -12){b.y+=22;b.x=33*(rand()-.5);b.z=rand()*31-22}
      const ease=(1-change), swirl=Math.sin(ph*.54)*.41
      tr.position.set((b.x+swirl)*ease+Math.round(b.x)*change,b.y+1.7*change,b.z)
      tr.rotation.set((Math.sin(ph)*.86+b.tilt*.22+b.ang)*ease,(b.spin*t*.74+b.tilt)*ease,(.46*Math.sin(ph*.88)+b.tilt*.46-.76)*ease)
      tr.scale.setScalar(b.scale*smooth(depth,.28,1.63));tr.updateMatrix();batch.setMatrixAt(i,tr.matrix)
    }
    batch.instanceMatrix.needsUpdate=true
    hold=down;mat.uniforms.time.value=t;mat.uniforms.change.value=change
    bg.aspect.value=a;bg.intensity.value=1.2-change;bg.spot.value.set(.51+x*.08,.54)
    bg.time.value=t;mist.uniforms.time.value=t;mist.cloud.position.z=camera.position.z-10
    mist.uniforms.size.value=1.28;mist.uniforms.alpha.value=.74
    stream.material.uniforms.p.value=change;stream.material.uniforms.time.value=t
    stream.visible=change>0
  }}
}
export default storm
