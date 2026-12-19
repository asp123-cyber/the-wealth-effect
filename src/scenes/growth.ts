import * as T from 'three'
import type { Factory } from '../types'
import { compound } from '../finance'

const n = 11
const thickness = .118
const arcRadius = 7.2
const arcSpan = 1.56
const arcOrigin = 6.1
const tau = 2 * Math.PI
const { sin, cos, max, min, exp } = Math
const clamp = (x:number) => min(1, max(0, x))
const smooth = (x:number) => { x = clamp(x); return x*x*(3-2*x) }

// Original coin die. The channels store two derivatives of the engraving
// and the relief height, so the finest cuts remain stable at a distance.
function die() {
  const size = 768
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d', {willReadFrequently:true})!
  g.fillStyle = '#444'
  g.fillRect(0, 0, size, size)
  g.translate(size/2,size/2)
  const ring = (r:number, width:number, color:string) => {
    g.beginPath()
    g.lineWidth=width
    g.strokeStyle=color
    g.arc(0,0,r,0,tau)
    g.stroke()
  }
  ring(367,14,'#aaaaaa')
  ring(352,3,'#111')
  ring(342,3,'#eee')
  ring(329,6,'#222')
  ring(245,3,'#bbb')
  ring(236,5,'#161616')
  ring(227,3,'#bbb')
  for(let i=0; i<160; i++){
    g.rotate(tau/160)
    g.fillStyle = '#ccc'
    g.beginPath()
    g.arc(0,331,4,0,tau)
    g.fill()
  }
  for(let i=0; i<120; i++){
    g.rotate(tau/120)
    g.fillStyle = '#777'
    g.fillRect(-1.5,-219,3,i%3===0?52:40)
  }
  const label = (text:string, radius:number, angle:number, font:number) => {
    g.save()
    g.fillStyle = '#ddd'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = 'bold '+font+'px Georgia, serif'
    g.rotate(-angle/2)
    for(const ch of text){
      g.fillText(ch,0,-radius)
      g.rotate(angle/(text.length-1))
    }
    g.restore()
  }
  label('THE WEALTH EFFECT', 285, 2.63, 49)
  label('FINE GOLD   •   999.9', -286, -2.46, 48)
  g.rotate(-Math.PI)
  for(const sign of [-1,1]){
    g.fillStyle='#fff'
    g.beginPath()
    for(let j=0;j<10;j++){
      const a=tau*j/10
      const r=j%2===0?20:8
      g.lineTo(sign*285+sin(a)*r, -cos(a)*r)
    }
    g.fill()
  }
  g.font='bold 377px Georgia, serif'
  g.textAlign='center'
  g.lineWidth=16
  g.strokeStyle='#171717'
  g.strokeText('$',0,118)
  g.fillStyle='#eee'
  g.fillText('$',0,118)
  g.filter='blur(1.45px)'
  g.drawImage(canvas, -size/2, -size/2)
  const pix=g.getImageData(0,0,size,size)
  const src=pix.data.slice()
  for(let i=0;i<src.length;i+=4) {
    const l=src[i-8] ?? src[i], r=src[i+8] ?? src[i]
    const t=src[i-size*8] ?? src[i], b=src[i+size*8] ?? src[i]
    pix.data[i]=128 + .61*(l-r)
    pix.data[i+1]=128 + .61*(t-b)
    pix.data[i+2]=src[i]
  }
  g.putImageData(pix,0,0)
  const tex=new T.CanvasTexture(canvas)
  tex.anisotropy=4
  return tex
}

// Beveled cylindrical blanks with a raised edge on both faces.
function coinGeometry(detail:number){
  const profile: T.Vector2[] = []
  const half=thickness*.5
  const section=detail>=2 ? [[0,4],[.454,4],[.470,0],[.492,0],[.505,12],[.505,16]]
    : [[0,0],[.492,0],[.505,14]]
  for(const [r,y] of section){
    profile.push(new T.Vector2(r,y*.001-half))
  }
  profile.push(...profile.slice().reverse().map(({x,y})=>new T.Vector2(x,-y)))
  return new T.LatheGeometry(profile, [26,42,72,160][detail])
}
const noise = `
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3,p3.yzx + 33.33);
  return fract((p3.x + p3.y)*p3.z);
}`
const finish=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`

function coinSurface(env:T.Texture, face:T.Texture, reflection:boolean) {
  return new T.ShaderMaterial({
    uniforms:{
      uEnv:{value:env}, uDie:{value:face},
      uMirror:{value:reflection?-1:1}, uTime:{value:0}
    },
    side:reflection?T.BackSide:T.FrontSide,
    vertexShader:`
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
    `,
    fragmentShader:`
      uniform sampler2D uEnv, uDie;
      uniform float uMirror, uTime;
      varying vec3 vP, vLocal, vN, vT, vB;
      varying float vRim;
      ${noise}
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
        ${finish}
      }
    `
  })
}

function environment(){
  const dome=new T.Mesh(new T.SphereGeometry(120,32,16),new T.ShaderMaterial({
    side:T.BackSide,
    depthWrite:false,
    vertexShader:`
      varying vec3 vP;
      void main(){
        vP=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 vP;
      ${noise}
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
        ${finish}
      }
    `
  }))
  dome.renderOrder=-5
  return dome
}

function blackGlass(){
  const plate=new T.Mesh(new T.PlaneGeometry(95,95),new T.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    uniforms:{uTime:{value:0}},
    vertexShader:`
      varying vec3 vP;
      void main(){
        vP=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
      }
    `,
    fragmentShader:`
      varying vec3 vP;
      uniform float uTime;
      ${noise}
      float line(float w, float x) {
        return 1.-smoothstep(.0,w+fwidth(x),abs(x));
      }
      void main() {
        vec2 p=vP.xz+vec2(0.,${arcOrigin});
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
        float scale=a*${10/arcSpan};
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
        ${finish}
      }
    `
  }))
  plate.rotation.x=-Math.PI/2
  plate.renderOrder=-2
  return plate
}

// The flux follows the actual current stack heights. Simulate all motes in
// one draw call and infer soft circles of confusion from the view depth.
function flux(heights:Float32Array){
  const geo=new T.BufferGeometry()
  const count=28000
  const data=new Float32Array(count*3)
  let seed=69420
  for(let i=0;i<data.length;i++){
    seed=(seed*16807)%2147483647
    data[i]=seed/2147483647
  }
  geo.setAttribute('position',new T.BufferAttribute(data,3))
  const cloud=new T.Points(geo,new T.ShaderMaterial({
    transparent:true,
    depthWrite:false,
    blending:T.AdditiveBlending,
    uniforms:{
      uHeights:{value:heights},uTime:{value:0},uSpan:{value:1},
      uDensity:{value:1},uFocus:{value:16}
    },
    vertexShader:`
      uniform float uHeights[${n}],uTime,uSpan,uDensity,uFocus;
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
        float a=(u-.5)*${arcSpan};
        float phi=position.y*6.283185;
        float r=${arcRadius};
        float z0=${arcOrigin};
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
    `,
    fragmentShader:`
      varying float vBrightness,vBlur,vSeed;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float spot=mix(exp(-5.*r*r),.62*(1.-smoothstep(.35,1.,r)),smoothstep(.0,1.,vBlur));
        vec3 gold=mix(vec3(1.,.285,.032),vec3(1.,.72,.24),vSeed);
        gl_FragColor=vec4(gold*max(1.,vBrightness),min(1.,vBrightness)*spot);
        ${finish}
      }
    `
  }))
  cloud.frustumCulled=false
  return cloud
}

const makeGrowth:Factory=({env,renderer})=>{
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(33,1,.05,200)
  const floor=blackGlass()
  const face=die()
  const geometries=[0,1,2].map(coinGeometry)
  const geometry=geometries[2]
  const stacks=new T.InstancedMesh(geometry,coinSurface(env,face,false),n*128)
  const mirror=new T.InstancedMesh(geometry,coinSurface(env,face,true),n*128)
  const emblem=new T.InstancedMesh(coinGeometry(3),stacks.material,1)
  emblem.frustumCulled=stacks.frustumCulled=mirror.frustumCulled=false
  stacks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mirror.instanceMatrix=stacks.instanceMatrix
  const heights=new Float32Array(n)
  const trajectory=new Float32Array(n)
  const particles=flux(trajectory)
  const dummy=new T.Object3D()
  const target=new T.Vector3()
  const hero=new T.Vector3()
  const focus=new T.Vector3()
  const drawingSize=new T.Vector2()
  let level=0
  let first=true
  scene.add(environment(),floor,stacks,mirror,particles,emblem)
  return { scene, camera, update(f) {
    const state=f.state
    const t=f.reduced?0:f.t
    const p=f.reduced ? .32 : f.p
    const aspect=f.w/f.h
    const span=smooth((p+.025)/.339)
    const final=compound(state)
    // Compress only the scale of the composition, preserving the relative
    // values at all time slices. Round visual height to full minted pieces.
    const maximum=1.35+1.8*Math.log10(1+final/1000)
    const ease=first||f.reduced||f.show ? 1 : 1-exp(-f.dt*9)
    level+=(maximum-level)*ease
    let count=0
    for(let i=0;i<n;i++) {
      const u=i/(n-1)
      const year=u*state.years
      const before=Math.floor(year)
      const value=T.MathUtils.lerp(compound(state,before),compound(state,Math.ceil(year)),year-before)
      const pieces=max(1,Math.round(maximum*value/(thickness*max(1,final))))
      trajectory[i]+=(pieces*thickness-trajectory[i])*ease
      const goal=pieces*thickness*smooth((span-u*.85)/.15)
      heights[i]+=(goal-heights[i])*ease
      const a=(u-.5)*arcSpan
      const h=heights[i]/thickness-.00002
      const x=arcRadius*sin(a), z=arcRadius*cos(a)-arcOrigin
      for(let j=0;j<Math.ceil(h);j++) {
        const fill=smooth(h-j)
        const jitter=23.52*i+j*345.7
        const fall=(1-fill)
        dummy.position.set(x+.019*sin(jitter),thickness*(j+.5)+.47*fall,z+.019*cos(jitter))
        dummy.rotation.set(fall*.66,.27*sin(jitter),fall*.43)
        dummy.scale.setScalar(max(.001,1-fall**3))
        dummy.updateMatrix()
        stacks.setMatrixAt(count++,dummy.matrix)
      }
    }
    const center=(span-.5)*arcSpan
    const arrival=smooth((span-.2)/.6)
    const place=min(n-2,Math.floor(span*(n-1)))
    const guide=T.MathUtils.lerp(trajectory[place],trajectory[place+1],span*(n-1)-place)
    hero.set(arcRadius*sin(center),guide+1.36+.11*sin(t*1.43),arcRadius*cos(center)-arcOrigin)
    dummy.position.copy(hero)
    dummy.scale.setScalar(1.87-.15*arrival)
    dummy.rotation.set(1.13+.19*sin(t*.5),.18*cos(t*.66),-.08+.38*sin(t*.65))
    dummy.updateMatrix()
    emblem.setMatrixAt(0,dummy.matrix)
    emblem.instanceMatrix.needsUpdate=true
    stacks.geometry=geometries[f.quality]
    mirror.geometry=geometries[0]
    stacks.count=mirror.count=count
    stacks.instanceMatrix.needsUpdate=true
    stacks.material.uniforms.uTime.value=mirror.material.uniforms.uTime.value=t
    floor.material.uniforms.uTime.value=t
    const controls=particles.material.uniforms
    controls.uTime.value=t
    controls.uSpan.value=span
    controls.uDensity.value=renderer.getDrawingBufferSize(drawingSize).y/960
    particles.geometry.setDrawRange(0,[10000,19000,28000][f.quality])
    mirror.visible=f.quality>0

    const mobile=aspect<.95
    const offsetX=mobile?0:.122-.02*smooth((p-.38)/.37)
    const offsetY=mobile ? .142 : 0
    const dolly=smooth((p-.71)/.28)
    const climb=f.reduced ? .18 : .13+.22*p+.035*f.y
    const yaw=f.reduced?0:-.41+.83*p+.135*f.x+.04*sin(t*.23)
    const scale=max(1,(level+2.1)/8.3)
    let distance=max((mobile?30:19.6)*scale,(mobile?22:33)/aspect)
    distance*=.53+.47*span
    target.set(-4.7*(1-span),1.25+span*(level*.50-.47),0)
    focus.copy(target).lerp(hero,dolly)
    distance=T.MathUtils.lerp(distance,mobile?8.5:4.6,dolly)
    camera.position.set(
      distance*sin(yaw)*cos(climb),distance*sin(climb),distance*cos(yaw)*cos(climb)
    ).add(focus)
    camera.aspect=aspect
    camera.setViewOffset(f.w,f.h,-f.w*offsetX,f.h*offsetY,f.w,f.h)
    camera.lookAt(focus)
    camera.updateProjectionMatrix()
    controls.uFocus.value=distance
    first=false
  }}
}

export default makeGrowth
