import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { getCar } from './concept'
import type { Factory } from '../types'

export const ready = getCar()

const paints = [0xdcb780, 0x252a32, 0xcc0917, 0xd5dee9].map(c => new T.Color(c))
const temperatures = [0xffc480, 0x9bd8ff, 0xff5b2e].map(c => new T.Color(c))
const { smoothstep, lerp, clamp } = T.MathUtils
const { sin, cos } = Math

// The cylindrical studio wall has fluted panels, narrow strip lights and haze.
// Its geometry and luminance are shared by the planar reflection and the camera.
const wallVertex = /*glsl*/`
  varying vec3 world;
  void main() {
    world=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const wallFragment = /*glsl*/`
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
  }`

// Height-dependent blur, grazing reflection, wheel contact and broad LED pools.
const floorShader = {
  uniforms: {
    color: {value:null}, textureMatrix: {value:null}, tDiffuse: {value:null},
    tint: {value:new T.Color()}, power: {value:1}, lamps: {value:1}, mirror: {value:1},
  },
  vertexShader: /*glsl*/`
    uniform mat4 textureMatrix;
    varying vec4 coord;
    varying vec3 world;
    void main() {
      world=(modelMatrix*vec4(position,1.)).xyz;
      coord=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader: /*glsl*/`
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
    }`,
}

function headlightFlares() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.translate(128,64)
  for (const [width,height,strength] of [[128,1.6,.77],[89,7,.43],[54,36,.32],[10,7,.95]]) {
    ctx.save()
    ctx.scale(width,height)
    const glow = ctx.createRadialGradient(0,0,0,0,0,1)
    glow.addColorStop(0,`rgba(245,250,255,${strength})`)
    glow.addColorStop(.35,`rgba(194,220,255,${strength*.37})`)
    glow.addColorStop(1,'rgba(158,196,255,0)')
    ctx.fillStyle = glow
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const flares = [-1,1].map(sign => {
    const material = new T.SpriteMaterial({
      map:texture, color:new T.Color(3,3,3), blending:T.AdditiveBlending,
      depthWrite:false, depthTest:false, transparent:true,
    })
    const sprite = new T.Sprite(material)
    sprite.position.set(sign*.61,.631,2.23)
    sprite.scale.set(1.54,.77,1)
    sprite.renderOrder = 8
    return sprite
  })
  return flares
}

const showroom: Factory = ({ env }) => {
  const scene = new T.Scene()
  scene.background = new T.Color(0x040406)
  scene.environment = env
  const camera = new T.PerspectiveCamera(26,16/9,.022,80)
  const tint = new T.Color().copy(temperatures[0])
  const wall = new T.Mesh(new T.CylinderGeometry(11.5,11.5,20,96,1,true),new T.ShaderMaterial({
    uniforms: { tint:{value:tint}, power:{value:0}, phase:{value:0} },
    side:T.BackSide, vertexShader:wallVertex, fragmentShader:wallFragment,
  }))
  wall.position.y=9.8
  const floor = new Reflector(new T.PlaneGeometry(64,64),{
    textureWidth:832, textureHeight:468, multisample:0, shader:floorShader,
  })
  floor.rotation.x=-Math.PI/2
  floor.position.y=-.001
  const floorUniforms = (floor.material as T.ShaderMaterial).uniforms
  floorUniforms.tint.value=tint
  const capture = floor.onBeforeRender
  const skip = () => {}
  const sweep = new T.PointLight(0xffd397,0,10,1.8)
  const rim = new T.DirectionalLight(0xffefd5,1)
  const fill = new T.DirectionalLight(0xc9deff,.26)
  const interior = new T.PointLight(0xffdcac,0,2,2)
  interior.position.set(.31,.98,.5)
  const flares = headlightFlares()
  scene.add(floor,wall,sweep,rim,fill,interior,...flares)

  // Keep the material graph local to this scene, while reusing the geometry.
  const materials = new Map<string,T.MeshPhysicalMaterial>()
  const wheels:T.Object3D[]=[]
  let door: T.Object3D | undefined
  const ribbon = { value:0 }
  const brightness = { value:0 }
  ready.then(template => {
    const car = template.clone()
    car.traverse(obj=>{
      if (/^Wheel(Front|Rear)[RL]$/.test(obj.name)) wheels.push(obj)
      if (obj.name==='BodyDoorLColor1') door=obj
      if (!(obj instanceof T.Mesh)) return
      const name:string=obj.material.name
      if (materials.has(name)) {
        obj.material=materials.get(name)!
        return
      }
      let mat:T.MeshPhysicalMaterial=obj.material.clone()
      if (name==='Glass') {
        mat = new T.MeshPhysicalMaterial({
          color:0x121921, metalness:.66, roughness:.085, clearcoat:1,
          clearcoatRoughness:.04, transparent:true, depthWrite:false, opacity:.71,
        })
      }
      if (name.startsWith('Paint')) {
        mat.metalness=.81
        mat.roughness=.255
        mat.normalScale.setScalar(.075)
        mat.clearcoat=1
        mat.clearcoatRoughness=.055
        // Trace a moving strip-light reflection against the actual PBR normal.
        mat.onBeforeCompile=shader=>{
          Object.assign(shader.uniforms,{ribbon,brightness,tint:{value:tint}})
          shader.fragmentShader='uniform float ribbon, brightness; uniform vec3 tint;\n'+shader.fragmentShader.replace(
            '#include <opaque_fragment>', /*glsl*/`
              vec3 reflectionDir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
              vec3 surface=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
              float band=abs(reflectionDir.y-.28-reflectionDir.z*.32);
              float streak=1.-smoothstep(.004,.035,band);
              float spot=exp(-abs(surface.z-ribbon)*3.2);
              float edge=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
              outgoingLight+=brightness*tint*(.035+.36*edge)*(.8*streak+spot*1.7+.16*exp(-band*4.));
              #include <opaque_fragment>`)
        }
      }
      if (name==='Paint 1 Carmine') mat.color.copy(paints[0])
      if (name==='Paint 2 Carmine') mat.color.set(0x202228)
      if (name==='Interior 3 Carmine') mat.color.set(0x643223)
      if (name==='Rim2') { mat.roughness=.21;mat.color.set(0xb8ae9c) }
      if (name==='Rim1') { mat.metalness=.75;mat.color.set(0x3a3c40) }
      if (name==='Brake') mat.color.set(0xb1732a)
      if (name==='Signallight') mat.emissiveIntensity=0
      materials.set(name,mat)
      obj.material=mat
    })
    scene.add(car)
  })

  const pos = new T.Vector3()
  const target = new T.Vector3()
  const cockpit = new T.Vector3(.20,.855,.47)
  const dash = new T.Vector3(.015,.68,1.005)
  const white = new T.Color(0xfff9f3)
  const led = new T.Color(0xe2f4ff)
  let drag=0,prevX=0,wasDown=false

  return {scene,camera,update({p,t,dt,x,y,w,h,quality,reduced,show,state,down}){
    const ratio=w/h
    const motion=reduced?0:1
    const fade=reduced?1:1-Math.exp(-dt*6.5)
    const lamps=smoothstep(p,.105,.13)
    const light=.035+.965*smoothstep(p,.035,.245)
    const approach=smoothstep(p,.70,.985)
    const open=smoothstep(p,.575,.785)
    const inCabin=smoothstep(p,.81,.97)
    const yaw=lerp(-.045,2.22,smoothstep(p,0,.80))
    if (down && wasDown && !show) drag=clamp(drag+(x-prevX)*1.6,-1.08,1.08)
    else drag*=Math.exp(-dt*1.6)
    prevX=x
    wasDown=down
    const theta=yaw+(show?0:drag)+motion*(x*.143+.026*sin(.39*t))
    const angle=theta*(1-approach)+2.06*approach
    const distance=(6.22+1.15*sin(yaw))*Math.max(.93,1.64/ratio)*(show?1:ratio<.94?.98:1.145)
    const lift=1.23+.34*sin(p*6-1.2)+.32*Math.sin(p*4)+.20*y*motion
    pos.set(sin(angle)*distance,.57+(lift-.57)*Math.max(1,1.5/ratio),cos(angle)*distance+.18).lerp(cockpit,approach)
    target.set(.06*sin(angle),.57+.026*y,.24).lerp(dash,smoothstep(p,.71,.98))
    camera.position.copy(pos)
    camera.lookAt(target)
    camera.aspect=ratio
    camera.fov=lerp(26,58,inCabin)
    camera.setViewOffset(w,h,0,show?0:h*(ratio<.9?.059:.033)*(1-approach),w,h)
    camera.updateProjectionMatrix()
    const body=materials.get('Paint 1 Carmine')
    if(body)body.color.lerp(paints[state.paint],fade)
    const glass=materials.get('Glass')
    if(glass)glass.opacity=.65-.35*inCabin
    const source=materials.get('Headlight')
    if(source) {source.emissive.copy(led);source.emissiveIntensity=13*lamps}
    const brake=materials.get('Brakelight')
    if(brake)brake.emissiveIntensity=lamps*6
    const dashLight=materials.get('Dashboard')
    if(dashLight)dashLight.emissiveIntensity=lamps*1.95
    if(door)door.rotation.z=-open*1.08
    for(const wheel of wheels){
      const front=wheel.name.includes('Front')
      wheel.rotation.set(-p*2.65-motion*t*.068,0,front?-.13-.08*Math.cos(p*4):0,'ZXY')
    }
    flares.forEach((flare,i)=>{
      const side=sin(theta)*(i===1?1:-1)
      flare.material.opacity=lamps*smoothstep(cos(theta)+side*.46,.30,.66)*(.7+.26*Math.cos(theta))
    })
    tint.lerp(temperatures[state.studio],fade)
    wall.material.uniforms.phase.value=p*3+motion*t*.175
    wall.material.uniforms.power.value=light
    floorUniforms.power.value=light
    floorUniforms.lamps.value=lamps
    const mirror=quality>0 && approach<.96
    floor.onBeforeRender=mirror?capture:skip
    floorUniforms.mirror.value=mirror?1:0
    brightness.value=light
    ribbon.value=3.1-6*smoothstep(p,.06,.69)
    sweep.position.set(1.6+.3*cos(p*9),2.1,ribbon.value)
    sweep.intensity=light*10
    sweep.color.copy(tint)
    rim.position.set(-3.2,1.6,-2.2)
    rim.color.copy(tint).lerp(white,.27)
    rim.intensity=light*2.3
    fill.position.set(2.2,3.8,2.6)
    fill.intensity=light*.58
    interior.color.copy(white).lerp(tint,.49)
    interior.intensity=.063*light+.64*approach
    scene.environmentIntensity=light*.96
    scene.environmentRotation.y=p*2.4+1.57+.018*motion*t
  }}
}
export default showroom
