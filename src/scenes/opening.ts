import * as T from 'three'
import { air, dust } from './atmosphere'
import type {Factory} from '../types'

const opening:Factory = ({front,back}) => {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(36,1,.01,40)
  const haze=air(scene), particles=dust(scene,3800,6,5)
  const u={front:{value:front},back:{value:back},time:{value:0},key:{value:new T.Vector3()},advance:{value:0}}
  const paper = new T.ShaderMaterial({
    side:T.DoubleSide, uniforms:u,
    vertexShader:`
    varying vec2 vUv;
    varying vec3 world;
    uniform float time,advance;
    void main(){
      vUv=uv;
      vec3 p=position;
      float x=p.x,y=p.y, t=time*.51;
      // A travelling flex across the engraved paper, torsion about the long axis,
      // then a tighter counter-curl at the two ends.
      float phase=x*3.52-y*.86+sin(t)*.37 +advance*2.;
      float bend=.195*sin(phase)+.027*sin(2.*phase+.58*t);
      p.z=bend+(.47*x+.18*sin(t+.74))*y+.14*y*y;
      p.y+=.088*sin(phase+.42)+.022*cos(t+3.1*x);
      p.x-=.063*x*x*x+.044*x*y+.03*sin(phase*1.7)*y;
      p.z+=.18*pow(abs(x),6.)+.009*sin(14.*x+2.*y+.76*t);
      p.z+=.0015*cos(83.*x+11.*y)+.0012*sin(43.*y-61.*x);
      vec4 w=modelMatrix*vec4(p,1.);
      world=w.xyz;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader:`
    varying vec2 vUv;
    varying vec3 world;
    uniform sampler2D front,back;
    uniform vec3 key;
    uniform float time;
    float hash(vec2 uv){
      vec3 p=fract(uv.xyx*.1031); p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    void main(){
      vec2 uv=vUv;
      vec3 paper=gl_FrontFacing?texture2D(front,uv).rgb:texture2D(back,vec2(1.-uv.x,uv.y)).rgb;
      float value=dot(paper,vec3(.234,.683,.083));
      vec3 albedo=mix(paper,vec3(value),.47)*vec3(.96,1.,1.04);
      vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
      vec3 L=normalize(key-world),V=normalize(cameraPosition-world);
      float light=max(dot(normal,L),0.);
      float spec=pow(max(0.,dot(normal,normalize(V+L))),16.);
      float rim=pow(1.-abs(dot(normal,V)),3.);
      float fall=1.-.74*smoothstep(.24,.59,length((uv-.5)*vec2(.94,.77)));
      float fiber=hash(floor(uv*vec2(2440.,1000.)))-.5;
      vec3 warm=vec3(1.,.8,.47);
      vec3 c=albedo*(vec3(.028,.036,.035)+warm*(light*1.13+.122*exp(-19.*pow(abs(uv.x-.5),2.)))*fall);
      c+=warm*(spec*.10+rim*.23)+vec3(.005,.008,.006);
      c*=1.+fiber*.18;
      float edge=min(min(uv.x,1.-uv.x)*2.38,min(uv.y,1.-uv.y));
      c+=warm*(.17+light*1.55+rim)*exp(-edge*350.);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  })
  const bill=new T.Mesh(new T.PlaneGeometry(2,.84,176,64),paper)
  scene.add(bill)
  return {scene,camera,update({p,t,x,y,w,h,show,down,reduced}){
    const a=w/h, mobile=a<.9, focusX=mobile?.5:.697, focusY=mobile?.682:.51
    const k=reduced?0:Math.min(1,p*p*(.85+p*.18))
    const phase=t*.37
    camera.aspect=a;camera.updateProjectionMatrix()
    camera.position.set(x*.18+.12*Math.sin(phase),y*.14,5-.07*Math.cos(phase*.92))
    camera.lookAt(0,0,0)
    const wide=5*2*Math.tan(camera.fov*Math.PI/360)*a
    const s=Math.min(wide*(mobile?.406:.202),mobile?1.44:1.64)
    const slide=T.MathUtils.smoothstep(k,.01,.96)
    const baseX=wide*(focusX-.5)*(1-slide)
    const baseY=wide/a*(focusY-.5)*(1-slide)
    bill.position.set(baseX+.028*Math.cos(phase),baseY+.055*Math.sin(phase*1.32),k*4.85)
    bill.scale.setScalar(s*(1+.19*k))
    bill.rotation.set(-.16+.105*Math.sin(phase*1.3)-y*.17+k*.5,
      -.252+.189*Math.sin(phase*.73)+x*(down?.6:.23)+k*(show?Math.PI*2:1.56),
      .344+.079*Math.sin(phase*1.07)-x*.04-k*.53,'ZXY')
    u.time.value=t;u.advance.value=k
    u.key.value.set(baseX+.64+x*1.7,baseY+2.1+y*1.1,1.65+k*4.5)
    haze.time.value=t; haze.aspect.value=a; haze.spot.value.set(focusX+.024*x,focusY+.03*y)
    particles.uniforms.time.value=t
    particles.uniforms.size.value=Math.min(1.9,Math.max(.85,w/1250))
    particles.cloud.position.z=k*2.6
    particles.cloud.rotation.y=x*.045
  }}
}
export default opening
