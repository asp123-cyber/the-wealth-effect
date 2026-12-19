import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Factory } from '../types'

const pi = Math.PI, tau = pi * 2, { cos, sin } = Math
const s = (a:number, b:number, v:number) => T.MathUtils.smoothstep(v, a, b)
const v3 = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
const metal = (color:number, roughness=.3, metalness=.95) => new T.MeshStandardMaterial({ color, roughness, metalness })
const solid = (color:number, intensity=1) => new T.MeshBasicMaterial({ color:new T.Color(color).multiplyScalar(intensity) })

function texture(w:number, h:number, draw:(ctx:CanvasRenderingContext2D)=>void) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h; draw(c.getContext('2d')!)
  const result = new T.CanvasTexture(c)
  result.colorSpace = T.SRGBColorSpace
  result.anisotropy = 4
  return result
}

// Convex brilliant cut. Use the same planes for triangle generation and
// tracing refracted rays inside the stone, without a depth map or BVH.
function gemstone(studio: T.Texture) {
  const xyz:number[] = []
  const planes:T.Vector4[] = []
  const ring = (count:number,r:number,y:number) => Array.from({length:count}, (_,i) => {
    const a = i*tau/count
    return v3(r*cos(a),y,r*sin(a))
  })
  const table = ring(8,.545,.44), edge = ring(16,1,0), tip = v3(0,-.94,0)
  const tri = (a:T.Vector3,b:T.Vector3,c:T.Vector3,add=true) => {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    if(n.dot(a)<0) { n.negate(); [b,c] = [c,b] }
    xyz.push(...a.toArray(), ...b.toArray(), ...c.toArray())
    if(add) planes.push(new T.Vector4(n.x,n.y,n.z,n.dot(a)))
  }
  for(let i=0;i<8;i++) {
    const a=table[i], b=table[(i+1)%8], l=edge[2*i], c=edge[2*i+1], r=edge[(2*i+2)%16]
    tri(v3(0,.44,0),a,b,i===0)
    tri(a,b,c); tri(a,c,l); tri(b,r,c)
    tri(tip,l,c); tri(tip,c,r)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz,3))
  geo.computeVertexNormals()
  const mat = new T.ShaderMaterial({
    uniforms: { planes:{value:planes}, studio:{value:studio} },
    vertexShader:`
      varying vec3 P, N, V;
      varying mat3 axes;
      void main(){
        P=position;
        N=normal;
        mat4 model=modelMatrix;
        #ifdef USE_INSTANCING
          model=modelMatrix*instanceMatrix;
        #endif
        axes=mat3(normalize(model[0].xyz),normalize(model[1].xyz),normalize(model[2].xyz));
        vec4 world=model*vec4(P,1.);
        V=(world.xyz-cameraPosition)*axes;
        gl_Position=projectionMatrix*viewMatrix*world;
      }
    `,
    fragmentShader:`
      uniform vec4 planes[${planes.length}];
      uniform sampler2D studio;
      varying vec3 P, N, V;
      varying mat3 axes;
      vec3 light(vec3 dir) {
        vec3 d=axes*dir;
        vec2 uv=vec2(atan(d.z,d.x)*0.15915494+0.5,asin(clamp(d.y,-1.,1.))*0.31830988+0.5);
        vec3 a=texture2D(studio,uv).rgb*.85;
        // The pavilion reflects the vault's dark ribs between the light strips.
        float panel=sin(atan(d.x,d.z)*8.);
        a*=.02+.98*smoothstep(-.34,.56,panel);
        a+=vec3(4.,3.,1.)*smoothstep(.988,.999,abs(d.y));
        a+=vec3(3.,4.,6.)*smoothstep(.958,.991,abs(d.x));
        return min(vec3(12.),a);
      }
      void main(){
        vec3 v=normalize(V);
        vec3 n=normalize(N);
        float f=pow(1.-abs(dot(v,n)),5.);
        vec3 L=light(reflect(v,n))*(.18+.82*f);
        vec3 rd=refract(v,n,1./2.418);
        vec3 p=P;
        for(int bounce=0;bounce<5;bounce++){
          float nearest=10.;
          for(int i=0;i<${planes.length};i++){
            vec4 wall=planes[i];
            float a=dot(wall.xyz,rd);
            float hit=(wall.w-dot(wall.xyz,p))/a;
            if(a>0.0001 && hit>0.00001 && hit<nearest){
              nearest=hit;
              n=wall.xyz;
            }
          }
          p+=rd*nearest;
          vec3 outRay=refract(rd,-n,2.418);
          if(dot(outRay,outRay)>0.){
            vec3 dispersion=vec3(light(refract(rd,-n,2.385)).r,light(outRay).g,light(refract(rd,-n,2.456)).b);
            L+=(1.-f)*dispersion;
            break;
          }
          rd=reflect(rd,n);
        }
        gl_FragColor=vec4(L+vec3(.006,.01,.024),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  return {geo, mat}
}

const vault: Factory = ({ env, front }) => {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(44, 1, .05, 65)
  scene.background = new T.Color(0x060607)
  scene.fog = new T.FogExp2(0x0f0d0b,.038)
  scene.environment = env
  scene.environmentIntensity = .45
  let seed=91
  const rnd = () => (seed = 16807*seed%2147483647) / 2147483647
  const ink = metal(0x151820,.38,.8), dark=metal(0x383e46,.3,.87)
  const silver = metal(0xb6bdc7,.235), steel=metal(0x778394,.31), trim=metal(0xeebf78,.24)
  const gold = metal(0xffbf42,.245), brass = metal(0x8f673f,.34), black=solid(0x080808)
  const lamp=solid(0xffdc98,3.9), led=solid(0xffedca,7), white=solid(0xd4e4ff,3.5)
  const glass=new T.MeshStandardMaterial({color:0xdbe7ff,metalness:.96,roughness:.08,transparent:true,opacity:.34,depthWrite:false})
  const group = (parent:T.Object3D,x=0,y=0,z=0) => {
    const g = new T.Group()
    g.position.set(x,y,z); parent.add(g)
    return g
  }
  type Batch = { parent:T.Object3D, geo:T.BufferGeometry, mat:T.Material, matrices:T.Matrix4[] }
  const batches = new Map<string,Batch>()
  const temp = new T.Object3D()
  function part(parent:T.Object3D, geo:T.BufferGeometry, mat:T.Material, x:number,y:number,z:number,
      w=1,h=1,d=1,rz=0,ry=0,rx=0) {
    const key = parent.id+'_'+geo.id+'_'+mat.uuid
    const batch = batches.get(key) || {parent,geo,mat,matrices:[] as T.Matrix4[]}
    temp.position.set(x,y,z); temp.rotation.set(rx,ry,rz,'ZYX'); temp.scale.set(w,h,d)
    temp.updateMatrix()
    batch.matrices.push(temp.matrix.clone())
    batches.set(key,batch)
  }
  const cube = new T.BoxGeometry(), soft = new RoundedBoxGeometry(1,1,1,1,.055)
  const tube = new T.CylinderGeometry(1,1,1,40), nut=new T.CylinderGeometry(1,1,1,6)
  const plane = new T.PlaneGeometry()
  function box(parent:T.Object3D,mat:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,rz=0,ry=0,bevel=false){
    part(parent,bevel?soft:cube,mat,x,y,z,w,h,d,rz,ry)
  }
  function disk(parent:T.Object3D,mat:T.Material,x:number,y:number,z:number,r:number,d:number,rz=0,hex=false) {
    part(parent,hex?nut:tube,mat,x,y,z,r,d,r,rz,0,pi/2)
  }
  // Turned steel rings. Rounded bevels catch moving strips of reflected light.
  function ring(parent:T.Object3D,mat:T.Material,z:number,inner:number,outer:number,depth:number,b=.018,x=0,y=0) {
    b = Math.min(b,(outer-inner)/2-.00001,depth/2-.00001)
    const h=depth/2
    const profile = [[inner,-h],[outer-b,-h],[outer,-h+b],[outer,h-b],[outer-b,h],[inner+b,h],[inner,h-b],[inner,-h]]
    const lathe = new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),128)
    part(parent,lathe,mat,x,y,z,1,1,1,0,0,pi/2)
  }
  function bolt(parent:T.Object3D,x:number,y:number,z:number,r:number,rot=0){
    disk(parent,ink,x,y,z,r*1.33,r*.38)
    disk(parent,silver,x,y,z+r*.345,r,r*.58,rot,true)
    disk(parent,dark,x,y,z+r*.64,r*.41,.008,rot,true)
  }
  function radial(count:number,fn:(a:number,x:number,y:number,i:number)=>void,offset=0){
    for(let i=0;i<count;i++){
      const a = i*tau/count+offset
      fn(a,cos(a),sin(a),i)
    }
  }
  const haloMap=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    for(const [k,a] of [[0,1],[.09,.64],[.24,.35],[.5,.12],[.72,.04],[1,0]])g.addColorStop(k,'rgba(255,255,255,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const halo = new T.MeshBasicMaterial({map:haloMap, color:0xffb343, transparent:true, blending:T.AdditiveBlending, opacity:.42, depthWrite:false})
  const ao = new T.MeshBasicMaterial({map:haloMap,color:0,transparent:true,opacity:1,depthWrite:false})
  const chamber = group(scene), vestibule=group(scene)
  const hinge = group(vestibule,-3.65,0,.93)
  const door = group(hinge,3.65,0,-.93)
  const wheel=group(door,0,0,.95)

  // Heavy coffered gate set into a ribbed service hall.
  for(let side of [-1,1]){
    for(let j=0;j<4;j++){
      const x = side*(4.5+1.32*j)
      box(vestibule,ink,x,.7,-.78,1.31,8.5,.44)
      for(let i=0;i<12;i++){
        box(vestibule,dark,x-.59+i*.107,.74,-.545,.03,8.33,.09)
      }
      box(vestibule,brass,x-.58*side,.55,-.47,.035,8.5,.13)
      if(j===1||j===3){
        box(vestibule,lamp,x,.5,-.41,.05,8,.06)
        part(vestibule,plane,halo,x,.5,-.35,1.1,16)
      }
    }
    for(let j=0;j<7;j++){
      const z=j*2.75
      box(vestibule,dark,side*7,.7,z,.25,8.5,2.745)
      box(vestibule,ink,side*6.85,.7,z,.5,8.5,.33)
      box(vestibule,trim,side*6.56,.7,z,.05,8.5,.11)
      box(vestibule,white,side*6.53,.7,z,.07,6.9,.039)
      box(vestibule,steel,side*3.5,-3.54,z,6.96,.14,2.73)
    }
    for(const x of [2.55,5.95]){
      box(vestibule,ink,x*side,-3.45,7,.17,.025,16)
      box(vestibule,trim,x*side,-3.435,7,.10,.009,16)
      box(vestibule,lamp,x*side,-3.426,7,.029,.009,16)
    }
  }
  box(vestibule,ink,0,4.4,-.71,8.1,2,.36)
  box(vestibule,ink,0,4,6.2,14,.45,14)
  for(let j=0;j<6;j++){
    box(vestibule,steel,0,3.72,1.1+j*2.5,14,.13,1.67)
    box(vestibule,led,0,3.635,1.1+j*2.5,3.2,.028,.13)
  }
  // Square bulkhead with a true through-hole.
  const outer = new T.Shape()
  outer.moveTo(-4,-3.65);outer.lineTo(4,-3.65);outer.lineTo(4,4);outer.lineTo(-4,4)
  const hole = new T.Path()
  hole.absarc(0,0,2.945,0,tau,true)
  outer.holes.push(hole)
  const bulkhead = new T.ExtrudeGeometry(outer,{depth:.5, bevelEnabled:false,curveSegments:64})
  part(vestibule,bulkhead,ink,0,0,-1.11)
  ring(vestibule,dark,-.51,2.94,3.73,.69,.06)
  ring(vestibule,steel,-.08,3.19,3.5,.42,.04)
  ring(vestibule,ink,.126,3.25,3.44,.04)
  ring(vestibule,trim,.164,3.23,3.255,.06)
  ring(vestibule,brass,-.11,3.52,3.56,.16)
  ring(vestibule,lamp,-.119,3.58,3.597,.16)
  ring(vestibule,trim,-.07,2.94,3.03,.37)
  ring(vestibule,steel,-.69,2.9,2.945,.95)
  ring(vestibule,lamp,-.88,2.89,2.90,.045)
  radial(48,(a,x,y)=>bolt(vestibule,x*3.35,y*3.35,.163,.05,a))
  for(let side of [-1,1]){
    const y=side*1.47
    box(vestibule,dark,-3.63,y,-.09,.55,.95,1.88,0,0,true)
    part(vestibule,tube,silver,-3.65,y,.93,.212,1.39,.212)
    for(let dy of [-.46,.46]){
      part(vestibule,tube,dark,-3.65,y+dy,.93,.275,.39,.275)
      part(vestibule,tube,trim,-3.65,y+dy,.93,.28,.045,.28)
    }
    box(door,dark,-2.63,y,.82,2.27,.44,.34,0,0,true)
    box(door,steel,-2.6,y,1,2.16,.149,.025)
    part(door,tube,steel,-3.65,y,.93,.295,.49,.295)
  }

  // Armoured slab, segmented face, graduations and individual locking pins.
  disk(door,dark,0,0,.12,2.91,1.18)
  ring(door,steel,.08,2.88,2.974,.94,.054)
  ring(door,ink,.45,2.9,3.104,.48,.045)
  ring(door,silver,.65,2.84,3.05,.175,.035)
  ring(door,trim,.73,2.86,2.91,.062)
  ring(door,ink,.725,2.41,2.833,.103)
  ring(door,steel,.753,2.51,2.81,.101)
  ring(door,dark,.738,1.03,2.42,.14,.035)
  ring(door,trim,.82,2.31,2.344,.045)
  ring(door,brass,.82,1.49,1.52,.04)
  ring(door,ink,.82,1.435,1.465,.035)
  radial(72,(a,x,y,i)=>{
    const r=2.682
    if(i%2===0)bolt(door,x*r,y*r,.82,.073,a)
    else box(door,brass,x*r,y*r,.81,.217,.023,.02,a)
  })
  radial(96,(a,x,y,i)=>box(door,i%4===0?trim:steel,x*2.213,y*2.213,.823,i%4===0?.153:.072,.016,.02,a))
  const pins:{stick:T.Group,x:number,y:number}[]=[]
  radial(12,(a,x,y,i)=>{
    const stick=group(door)
    pins.push({stick,x,y})
    part(stick,tube,silver,x*2.69,y*2.69,.016,.145,1.01,.145,a-pi/2)
    // Track and telescopic cylinder.
    box(door,ink,1.72*x,1.72*y,.855,1.55,.357,.092,a,0,true)
    part(stick,tube,silver,1.73*x,1.73*y,.946,.098,1.48,.098,a-pi/2)
    part(stick,tube,trim,2.406*x,2.406*y,.946,.143,.089,.143,a-pi/2)
    box(door,steel,1.83*x,1.83*y,.961,.348,.407,.331,a,0,true)
    box(door,ink,1.83*x,1.83*y,1.128,.098,.367,.015,a)
    for(const d of [-1,1])bolt(door,1.83*x+d*.114*y,1.83*y-d*.114*x,1.136,.038,a)
    if(i%2===0)box(door,trim,x*1.33,y*1.33,.986,.3,.283,.29,a,0,true)
  })
  // Centre escutcheon and hand wheel.
  disk(door,black,0,0,.87,1.096,.258)
  disk(door,steel,0,0,1,1.017,.219)
  ring(door,trim,1.11,.935,.994,.065)
  disk(door,ink,0,0,1.101,.87,.08)
  disk(door,dark,0,0,1.15,.672,.063)
  radial(48,(a,x,y,i)=>box(door,i%4===0?trim:silver,.78*x,.78*y,1.156,i%4===0?.129:.072,.021,.023,a))
  part(wheel,new T.TorusGeometry(1.15,.087,14,112),trim,0,0,.48)
  part(wheel,new T.TorusGeometry(1.15,.071,12,112),dark,0,0,.438)
  disk(wheel,silver,0,0,.421,.36,.414)
  disk(wheel,ink,0,0,.637,.317,.05)
  disk(wheel,trim,0,0,.696,.256,.121,0,true)
  disk(wheel,dark,0,0,.76,.191,.031)
  radial(6,(a,x,y)=>{
    part(wheel,tube,silver,.706*x,.706*y,.48,.061,.84,.061,a-pi/2)
    for(const r of [.435,1.039])part(wheel,tube,trim,r*x,r*y,.48,.085,.156,.085,a-pi/2)
    bolt(wheel,.3*x,.3*y,.657,.03,a)
  },pi/6)

  // The circular depository. Each bay is modelled down to the individual
  // drawer pulls, then instanced into a single batch per material.
  const floorY = -3.46, hallZ=-8.8
  function coffer(y:number, radius:number, width:number, mat:T.Material) {
    part(chamber,new T.TorusGeometry(radius,width,8,120),mat,0,y,hallZ,1,1,1,0,0,pi/2)
  }
  part(chamber,tube,ink,0,3.81,hallZ,8.54,.53,8.54)
  part(chamber,tube,dark,0,floorY-.16,hallZ,8.65,.32,8.65)
  for(const r of [2.3,4.15,5.3,6.9]){
    coffer(3.415,r,.097,brass)
    coffer(3.37,r-.16,.054,lamp)
    coffer(floorY,r,.017,trim)
    coffer(floorY,r-.08,.017,brass)
  }
  part(chamber,tube,brass,0,3.42,hallZ,2,.12,2)
  const boxes = metal(0x493f35,.35,.91)
  for(let i=2;i<=22;i++) {
    const angle = i*tau/24
    const x=Math.sin(angle), z=Math.cos(angle)
    const wall = (mat:T.Material,u:number,y:number,r:number,w:number,h:number,d:number,bevel=false) => {
      box(chamber,mat,r*x+u*z,y,hallZ+r*z-u*x,w,h,d,0,angle,bevel)
    }
    wall(ink,0,0,7.82,2.135,8.12,.26)
    for(let row=0;row<11;row++) {
      for(const side of [-1,1]){
        const u=side*.435, y=row*.567-2.91
        wall(rnd()>.19?boxes:dark,u,y,7.645,.836,.539,.15)
        wall(ink,u,y+.021,7.553,.221,.106,.034)
        wall(trim,u,y+.051,7.53,.238,.053,.033)
        wall(rnd()>.04?brass:lamp,u,y-.108,7.554,.11,.023,.036)
      }
    }
    wall(dark,.986,0,7.455,.227,7.42,.58)
    wall(brass,.986,0,7.085,.23,7.3,.19)
    wall(lamp,.986,0,6.97,.034,6.42,.087)
    part(chamber,plane,halo,6.90*x+.986*z,0,hallZ+6.90*z-.986*x,1.56,12,1,0,angle)
    for(const y of [3.249,-3.248]){
      wall(brass,0,y,7.41,2.09,.22,.59)
      wall(led,0,y,7.11,1.83,.015,.042)
    }
  }
  const goldBlank = new RoundedBoxGeometry(1,1,1,2,.104)
  const barPos = goldBlank.getAttribute('position')
  for(let i=0;i<barPos.count;i++){
    const k = barPos.getY(i)+.5
    barPos.setX(i,barPos.getX(i)*(1-.124*k))
    barPos.setZ(i,barPos.getZ(i)*(1-.22*k))
  }
  goldBlank.computeVertexNormals()
  const stamp = texture(512,192,c=>{
    c.strokeStyle='white'; c.fillStyle='white'; c.lineWidth=4
    c.textAlign='center'; c.font='bold 45px serif'
    c.fillText('F I N E   G O L D',256,52)
    c.font='bold 64px serif'; c.fillText('999.9',256,121)
    c.font='23px monospace'; c.fillText('A 0 1 8 4 6 0',256,162)
    c.strokeRect(3,3,506,186)
  })
  const imprint = new T.MeshBasicMaterial({ color:0x553800, map:stamp, transparent:true, opacity:.8, depthWrite:false })
  const bar = (parent:T.Object3D, x:number,y:number,z:number,w:number, angle=0, stamp=false) => {
    part(parent,goldBlank,gold,x,y,z,w,w*.206,w*.471,0,angle)
    if(stamp)part(parent,plane,imprint,x,y+w*.104,z,w*.645,w*.243,1,0,angle,-pi/2)
  }
  for(const side of [-1,1]){
    // Back-room bullion racks.
    for(let rack=0;rack<3;rack++){
      const x=side*(4.88-rack*.68),z=-7.63-rack*2.47
      box(chamber,ink,x,-2.435,z,2.26,2.023,2.16,0,0,true)
      box(chamber,trim,x,-1.464,z,2.26,.067,2.155)
      for(let level=0;level<6;level++){
        for(let j=0;j<6-level;j++)for(let k=0;k<2;k++){
          part(chamber,soft,gold,x+(k-.5)*1.058,-1.313+level*.217,z+(j-(5-level)*.5)*.34,1.036,.209,.325,0,.026*rnd())
        }
      }
    }
  }
  const paper = metal(0xd4cda8,.8,.02)
  paper.map=texture(4,128,c=>{
    for(let i=0;i<128;i++){
      c.fillStyle='hsl(64,10%,'+(56+rnd()*44)+'%)'; c.fillRect(0,i,4,1)
    }
  })
  const band=metal(0xe8d9b9,.66,.03)
  const note = new T.MeshStandardMaterial({map:front,roughness:.86})
  const cash = (g:T.Object3D,x:number,y:number,z:number,w:number,a=0) => {
    box(g,paper,x,y,z,w,w*.123,w*.425,0,a)
    part(g,plane,note,x,y+w*.062,z,w,w*.425,1,0,a,-pi/2)
    box(g,band,x,y,z,w*.17,w*.131,w*.431,0,a)
    for(const side of [-1,1]){
      const offset=side*w*.056
      box(g,trim,x+cos(a)*offset,y,z-sin(a)*offset,w*.018,w*.135,w*.438,0,a)
    }
  }
  const gem = gemstone(env)
  const anchors = [v3(-2.397,-.116,-8.94),v3(2.397,-.116,-8.94),v3(0,-.134,-8.28)]
  const selected = anchors.map(p=>group(chamber,p.x,p.y,p.z))
  const hitAreas = anchors.map((p,i)=>{
    const area = new T.Mesh(new T.BoxGeometry(2.04,2.52,1.66))
    area.position.copy(p); area.position.y-=.567
    area.updateMatrixWorld()
    area.userData.index=i
    return area
  })
  // Glass cases with dark polished stone plinths.
  for(let index=0;index<3;index++) {
    const {x,z}=anchors[index]
    const top=-1.292
    box(chamber,ink,x,-2.538,z,2.096,1.846,1.838,0,0,true)
    for(const y of [-3.282,-1.739]){
      box(chamber,brass,x,y,z,2.148,.182,1.894,0,0,true)
      box(chamber,lamp,x,y+.031,z,2.157,.021,1.903)
    }
    box(chamber,dark,x,-1.568,z,2.023,.127,1.805)
    box(chamber,trim,x,-1.518,z,2.076,.061,1.843)
    box(chamber,glass,x,-1.408,z,2.098,.145,1.897)
    box(chamber,ink,x,-1.326,z,2.108,.054,1.889)
    part(chamber,plane,ao,x,floorY+.031,z,4.89,4.133,1,0,0,-pi/2)
    for(const u of [-.989,.989]){
      box(chamber,brass,x+u,-2.54,z+.918,.034,1.539,.019)
      box(chamber,silver,x+u,-1.44,z,.042,.199,1.735)
      box(chamber,glass,x+u,top+.671,z,.036,1.367,1.849)
    }
    if(index===0){
      for(let layer=0;layer<4;layer++){
        for(let row=0;row<4-layer;row++) {
          for(let i=0;i<2;i++){
            bar(chamber,x+(i-.5)*.934,top+.096+layer*.19,z+(row-(3-layer)/2)*.425,.907,(rnd()-.5)*.049,true)
          }
        }
      }
      bar(selected[0],0,0,0,1.194,0,true)
    } else if(index===1){
      for(let column=0;column<2;column++){
        for(let row=0;row<3;row++){
          const height=5+Math.floor(rnd()*3)
          for(let k=0;k<height;k++){
            cash(chamber,x+(column-.5)*.962,top+.059+k*.121,z+(row-1)*.465,.914,(rnd()-.5)*.114)
          }
        }
      }
      cash(selected[1],0,0,0,1.331)
    } else {
      part(chamber,tube,trim,x,top+.07,z,.773,.133,.773)
      part(chamber,tube,ink,x,top+.165,z,.732,.082,.732)
      part(chamber,tube,lamp,x,top+.201,z,.261,.015,.261)
      radial(8,(a,u,v)=>{
        part(chamber,gem.geo,gem.mat,x+u*.596,top+.313,z+v*.596,.136,.136,.136,a+.35,a,.948)
      })
      part(selected[2],gem.geo,gem.mat,0,0,0,.827,.827,.827)
    }
  }

  // Columns of suspended dust and localized shafts under the ceiling lamps.
  const shaft = new T.ShaderMaterial({
    transparent:true, blending:T.AdditiveBlending, depthWrite:false, side:T.DoubleSide,
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 st;
      void main(){
        float a=pow(max(0.,sin(st.x*3.14159)),2.)*pow(st.y,1.9);
        gl_FragColor=vec4(1.,.622,.226,a*.15);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const planes = anchors.map(({x,z})=>{
    const shape=new T.PlaneGeometry(3.28,5.39)
    const pos=shape.getAttribute('position')
    for(let i=0;i<pos.count;i++)if(pos.getY(i)>0)pos.setX(i,pos.getX(i)*.34)
    const shaftMesh=new T.Mesh(shape,shaft)
    shaftMesh.position.set(x,.634,z+.85)
    chamber.add(shaftMesh)
    part(chamber,tube,led,x,3.332,z+.85,.563,.082,.563)
    part(chamber,plane,halo,x,3.287,z+.85,4.3,3.84)
    return shaftMesh
  })
  const dustCount=1050
  const positions = new Float32Array(dustCount*3)
  for(let i=0;i<dustCount;i++)positions.set([rnd()*12-6,rnd()*8-4,rnd()*23-14],i*3)
  const dustGeo=new T.BufferGeometry()
  dustGeo.setAttribute('position',new T.BufferAttribute(positions,3))
  const dustM=new T.PointsMaterial({map:haloMap,color:0xfbc277,size:.073,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.682})
  const dust=new T.Points(dustGeo,dustM)
  scene.add(dust)
  const spill = new T.MeshBasicMaterial({ map:haloMap,color:0xff982f,depthWrite:false,transparent:true,blending:T.AdditiveBlending,opacity:0 })
  part(vestibule,plane,spill,0,0,-1.53,11.4,10)
  part(vestibule,plane,spill,0,-3.392,.28,8,10,1,0,0,-pi/2)
  const point = (color:number,power:number,x:number,y:number,z:number,range:number) => {
    const lamp=new T.PointLight(color,power,range)
    scene.add(lamp);lamp.position.set(x,y,z)
    return lamp
  }
  const rim=point(0xffc67f,100,-3.22,2.194,3.45,10)
  const key=point(0xc4deff,80,3.61,1,4.422,11)
  const glow=point(0xffb556,0,1,0,-.71,9)
  const overhead=point(0xffd699,187,0,2.715,-6.413,12)
  const back=point(0xffaf41,80,0,.397,-9.923,9)
  scene.add(new T.HemisphereLight(0xffe4c1,0x454561,.369))

  for(const {parent,geo,mat,matrices} of batches.values()) {
    if(matrices.length===1){
      const mesh=new T.Mesh(geo,mat)
      mesh.applyMatrix4(matrices[0])
      parent.add(mesh)
    }else{
      const mesh=new T.InstancedMesh(geo,mat,matrices.length)
      matrices.forEach((m,i)=>mesh.setMatrixAt(i,m))
      parent.add(mesh)
    }
  }
  batches.clear()

  let canSelect=false, focus=-1, inspect=0
  const ray=new T.Raycaster(), pointer=new T.Vector2()
  const hit = (x:number,y:number) => {
    if(!canSelect)return -1
    ray.setFromCamera(pointer.set(x,y),camera)
    return ray.intersectObjects(hitAreas,false)[0]?.object.userData.index ?? -1
  }
  const looking = v3(), focal = v3()
  const lifters=[0,0,0]
  return {
    scene,camera,
    hover(x,y){ return hit(x,y)>=0 },
    pick(x,y,state){
      const target=hit(x,y)
      if(target===-1&&state.artifact===-1)return false
      state.artifact=target===state.artifact?-1:target
      return true
    },
    update({p,t,x,y,w,h,dt,reduced,quality,show,state}) {
      const a=w/h
      camera.aspect=a
      const narrow=1-s(.55,1.58,a)
      const time=reduced?0:t
      const mx=(show||reduced)?0:x, my=(show||reduced)?0:y
      const subject=show?-1:state.artifact
      const k=reduced?1:1-Math.exp(-10*dt)
      if(subject!==-1&&focus!==subject){
        if(inspect<.12)focus=subject
        else inspect+=(0-inspect)*k
      } else inspect+=((subject!==-1?1:0)-inspect)*k
      const progress=Math.max(p,inspect*.892)
      canSelect=progress>.676
      let turn=0
      for(let i=0;i<4;i++) turn+=s(i*.07,i*.07+.052,progress)*(.903+i*.167)
      wheel.rotation.z=turn
      const retract=s(.234,.317,progress)
      for(const {stick,x,y} of pins)stick.position.set(-retract*x*.421,-retract*y*.421,0)
      const opening=s(.319,.616,progress)
      const enter=s(.441,.91,progress)
      const inside=s(.636,.901,progress)
      hinge.rotation.y=-(1.54*opening+.104*s(.615,.9,progress))
      hinge.position.z=.93+.31*s(.295,.352,progress)
      const shine=s(.334,.473,progress)
      spill.opacity=shine*(1-s(.466,.72,progress))*.86
      glow.intensity=shine*(1-inside)*127
      rim.intensity=88*(1-.826*inside)
      key.position.x=3.61+mx*2+cos(time*.415)*.94
      key.position.y=1+my*1.4+sin(time*.571)
      overhead.position.x=sin(time*.437)*1.17+mx*.872
      overhead.intensity=96+16*sin(time*.633)
      back.intensity=43+28*shine
      chamber.visible=progress>.333
      vestibule.visible=progress<.82||narrow>.25
      dust.position.set(Math.sin(time*.13)*.54,Math.cos(time*.218)*.481,0)
      dustGeo.setDrawRange(0,quality===0?350:dustCount)
      planes.forEach(m=>m.quaternion.copy(camera.quaternion))

      const swing=sin(enter*pi)
      const drift=sin(time*.294)
      const near=s(0,.42,progress)
      const advance=s(.337,.72,progress)
      camera.fov=42+18*narrow+4*swing-3*inspect
      camera.updateProjectionMatrix()
      camera.position.set(
        -1.37+1.535*near+1.496*swing-.13*inside+mx*.519+drift*.211,
        -.81+.692*near+.538*inside+my*.34+.087*sin(time*.415),
        11.884-near*2.14-advance*6.743-enter*5.641+narrow*(2.15+1.429*inside)
      )
      looking.set(mx*.123+.692*swing,-.046-.529*enter+my*.119,.44-9.375*enter)
      selected.forEach((artifact,i)=>{
        const lift=lifters[i]+=((i===subject?1:0)-lifters[i])*k
        const pos=artifact.position
        pos.copy(anchors[i])
        pos.y+=lift*.347+.043*sin(time*1.113+i*.893)
        pos.z+=lift*.54
        artifact.rotation.set(
          i===2?.403+lift*.266+my*lift*.571:.252+lift*(.472+my*.25),
          i===2?.248+time*.322+mx*lift*.838:sin(time*.687+i)*.237+lift*mx*.871,
          .064*sin(time*.37+i)+lift*.133
        )
      })
      if(focus>=0&&inspect>0){
        const pos=selected[focus].position
        camera.position.lerp(focal.set(pos.x+.212*mx,pos.y+.337+my*.24,pos.z+2.621+narrow*.961),inspect)
        looking.lerp(focal.set(pos.x,pos.y-.414,pos.z),inspect)
      }
      camera.lookAt(looking)
      camera.rotateZ(reduced?0:-.044*(1-near)+.026*swing)
    }
  }
}
export default vault
