import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { film, type Weather } from './citySky'
import { getCar } from './concept'

const mat=(color:number,metalness=.38,roughness=.32)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
const light=(r:number,g:number,b:number)=>new T.MeshBasicMaterial({color:new T.Color(r,g,b),side:T.DoubleSide})
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const pearl=mat(0xf8edda,.12,.28), shell=mat(0x263341,.57,.22), chrome=mat(0xb1b1ac,.84,.16)
const smoked=mat(0x131e2c,.68,.133), timber=mat(0x724022,.1,.46), bronze=mat(0xb98040,.66,.22)
const ice=light(.67,1.12,1.69),warm=light(2.14,1.16,.37),ruby=light(5,.018,.003),windowGlow=light(.79,.36,.12)

// Combine parts that use the same finish, keeping the moving groups separate.
class Assembly {
  meshes = new Map<T.Material,T.BufferGeometry[]>()
  add(m:T.Material,geo:T.BufferGeometry,x=0,y=0,z=0) {
    let pieces=this.meshes.get(m)
    if(!pieces)this.meshes.set(m,pieces=[])
    const geometry=geo.index?geo.toNonIndexed():geo
    geometry.deleteAttribute('uv')
    geometry.deleteAttribute('tangent')
    geometry.translate(x,y,z)
    pieces.push(geometry)
  }
  box(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number) {
    this.add(m,new T.BoxGeometry(w,h,d),x,y,z)
  }
  oval(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number) {
    this.add(m,new T.SphereGeometry(1,18,12).scale(w,h,d),x,y,z)
  }
  beam(m:T.Material,x:number,y:number,z:number,x2:number,y2:number,z2:number,r:number) {
    const direction=vec(x2-x,y2-y,z2-z)
    const bar=new T.CylinderGeometry(r,r,direction.length(),7)
    bar.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),direction.normalize()))
    this.add(m,bar,(x+x2)/2,(y+y2)/2,(z+z2)/2)
  }
  group(){
    const root=new T.Group()
    for(const [m,geometries] of this.meshes) {
      const g=mergeGeometries(geometries)
      root.add(new T.Mesh(g,m))
    }
    this.meshes.clear()
    return root
  }
}

function vessel() {
  const craft=new Assembly()
  // Waterline profiles loft into the bow with progressively swept upper decks.
  function loft(m:T.Material,points:number[][],y:number,h:number,shift=0,slope=0) {
    const geometry=new T.BufferGeometry(), positions:number[]=[], index:number[]=[]
    const loop=points.concat(points.slice().reverse().map(([x,z])=>[x,-z]))
    for(const [i,[x,z]] of loop.entries()){
      positions.push(x,y,z,x+shift,y+h,z+Math.sign(z)*slope)
      const a=i*2,b=(a+2)%(loop.length*2)
      index.push(a,b,a+1,b,b+1,a+1)
      if(i>0&&i<points.length-1)index.push(1,a+1,a+3)
      if(i===points.length-1) {
        for(let j=0;j<points.length-1;j++){
          const l=j*2+1,r=(loop.length-j-1)*2+1
          index.push(l,r,l+2,l+2,r,r-2)
        }
      }
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geometry.setIndex(index)
    const result=geometry.toNonIndexed()
    result.computeVertexNormals()
    craft.add(m,result)
  }
  const hull=[[-28.4,4.7],[-26,5.4],[-14,5.84],[4,5.85],[14,5.5],[22,4.18],[27,2.32],[30,.12]]
  loft(shell,hull,-1.65,4.51,1.3,.16)
  loft(ice,hull,.055,.14,.04,.015)
  const main=hull.map(([x,z])=>[x+1.3,z+.18])
  loft(pearl,main,2.82,1.27,.32,.04)
  loft(warm,main,4.09,.085,.01,.06)
  loft(timber,main,4.14,.09)
  for (const side of [-1,1]) {
    for(let i=0;i<15;i++){
      const x=(i-8)*2.34
      const z=(x<-14?5.78+(x+14)*.035:x>4?5.94-.034*(x-4):5.93)*side
      craft.oval(i%6===2?windowGlow:smoked,x,1.96,z,.91,.24,.11)
    }
    const points=[[-26,5.3],[-12,5.86],[6,5.82],[16,5.45],[23,4.1],[28,2.26],[31,.14]]
    for(let i=1;i<points.length;i++) {
      const [x1,z1]=points[i-1],[x2,z2]=points[i]
      craft.beam(chrome,x1,5.03,z1*side,x2,5.03,z2*side,.052)
      const n=Math.ceil((x2-x1)/1.8)
      for(let j=0;j<n;j++) {
        const x=x1+(x2-x1)*j/n,z=(z1+(z2-z1)*j/n)*side
        craft.beam(chrome,x,4.19,z,x,5.07,z,.036)
      }
    }
  }
  craft.box(timber,-28,1.03,0,4.23,.36,9.8)
  for(let i=0;i<7;i++){
    craft.box(pearl,-28.6+i*.43,1.31+i*.437,0,.48,.44,7.88)
    craft.box(warm,-28.85+i*.43,1.42+i*.437,0,.06,.078,7.78)
  }
  for(let j=0;j<3;j++){
    const stern=-20+j*4.1,bow=18-3.61*j,y=4.23+j*2.63,d=4.71-j*.48
    const outline=[[stern,d-.6],[stern+1.6,d],[bow-4,d],[bow-2,d*.82],[bow-.58,d*.45],[bow,d*.07]]
    loft(pearl,outline,y,.57)
    loft(smoked,outline,y+.56,1.84,-1.35,-.152)
    const roof=[[stern-3.9,d-.84],[stern-3.1,d+.28],[bow-4,d+.27],[bow-1.75,d*.83],[bow-.97,d*.08]]
    loft(warm,roof,y+2.33,.096)
    loft(pearl,roof,y+2.44,.27)
    for(const sign of [-1,1]) {
      for(let x=stern+2;x<=bow-4;x+=2.79){
        craft.beam(chrome,x,y,d*sign,x-1.32,y+2.39,(d-.09)*sign,.104)
        if(j<2&&x<6)craft.beam(windowGlow,x+.056,y+.9,(d+.03)*sign,x+1.58,y+.9,(d+.03)*sign,.129)
      }
      craft.beam(pearl,stern+.1,y+.21,(d-.048)*sign,stern+3.35,y+2.36,(d-.14)*sign,.52)
      craft.beam(chrome,stern-3,y,d*sign,stern-3,y+2.47,d*sign,.09)
      craft.beam(warm,stern-3,y+.41,d*sign,stern,y+.41,d*sign,.043)
    }
  }
  craft.box(smoked,-.94,12.4,0,10,.62,3.9)
  craft.beam(chrome,-2,12.2,0,-3.89,16.91,0,.17)
  craft.beam(pearl,-.5,12.3,0,-3.55,15.74,0,.51)
  craft.beam(ice,-5.8,15.9,0,-1.85,15.9,0,.094)
  craft.beam(chrome,-3.81,16.32,0,-3.81,19.34,0,.063)
  craft.oval(ruby,-3.81,19.36,0,.16,.16,.16)
  for(const sign of [-1,1]){
    craft.beam(chrome,1,12.5,sign*2,1,13.61,sign*2,.22)
    craft.oval(pearl,1,13.86,sign*2,.86,.86,.86)
  }
  return craft.group()
}

function aircraft(){
  const jet=new Assembly()
  jet.oval(pearl,0,0,0,13.8,1.39,1.32)
  jet.oval(smoked,10.38,.44,0,2.3,.55,.94)
  for(const s of [-1,1]){
    for(let i=0;i<11;i++){
      const x=7.55-i*1.21
      jet.oval(i%7===1?smoked:windowGlow,x,.28,1.26*Math.sqrt(1-(x/14)**2)*s,.23,.26,.091)
    }
    jet.beam(bronze,-9.55,-.38,.86*s,9.7,-.31,.88*s,.11)
    jet.oval(shell,-7.62,.68,1.81*s,2.62,.71,.71)
    jet.oval(chrome,-5.7,.68,1.81*s,.52,.61,.61)
    jet.oval(smoked,-5.43,.68,1.81*s,.34,.52,.52)
    const foil=new T.Shape()
    foil.moveTo(2.32,0)
    foil.lineTo(-4.14,12.1*s)
    foil.lineTo(-4.96,12.1*s)
    foil.lineTo(-3.17,0)
    foil.closePath()
    const wing=new T.ExtrudeGeometry(foil,{depth:.19,bevelEnabled:false})
    wing.rotateX(Math.PI/2).rotateZ(-.024)
    jet.add(pearl,wing,0,-.31,0)
    jet.beam(chrome,-4.5,-.38,s*11.9,-4.86,.72,s*12.18,.115)
    jet.oval(s>0?ruby:ice,-4.86,.72,s*12.18,.19,.19,.19)
    jet.beam(pearl,-11.4,3.52,0,-13.4,3.52,4.83*s,.19)
  }
  const fin=new T.Shape()
  fin.moveTo(-13,0)
  fin.lineTo(-13.7,4.17)
  fin.lineTo(-12.43,4.17)
  fin.lineTo(-8.85,0)
  fin.closePath()
  jet.add(pearl,new T.ExtrudeGeometry(fin,{depth:.35,bevelEnabled:false}),0,0,-.176)
  jet.oval(ruby,-13.25,4.23,0,.14,.14,.14)
  return jet.group()
}

function terrace() {
  const a=new Assembly()
  const marble=mat(0x827568,.28,.28), alabaster=mat(0xded6c4,.15,.56), charcoal=mat(0x121921,.13,.62)
  const pool=mat(0x00647b,.24,.16)
  pool.emissive.setRGB(.003,.131,.148)
  const glass=mat(0xa1dfe9,.3,.12)
  glass.transparent=true
  glass.opacity=.16
  glass.depthWrite=false
  a.box(marble,0,-.15,0,34.7,.71,35.5)
  a.box(warm,0,-.57,0,34.67,.12,35.47)
  a.box(smoked,0,-.79,0,34.76,.32,35.57)
  a.box(timber,0,.23,0,34.6,.08,35.4)
  for(let i=0;i<49;i++)a.box(shell,0,.28,i*.71-17.5,34.6,.011,.012)
  a.box(pool,-13.75,.49,-4.2,7.17,.47,23.68)
  a.box(ice,-17.39,.41,-4.2,.035,.085,23.66)
  a.box(ice,-10.18,.714,-4.2,.095,.035,23.67)
  a.box(ice,-13.71,.714,7.71,7.23,.034,.053)
  a.box(marble,-9.78,.443,-4.2,.69,.43,23.77)
  a.box(marble,-13.65,.443,8.08,7.32,.43,.76)
  for(let i=0;i<3;i++) {
    const z=9.7+i*2.1
    a.box(smoked,-12.76,.48,z,3.7,.41,1.62)
    a.box(alabaster,-12.76,.76,z,3.76,.21,1.62)
    a.add(alabaster,new T.BoxGeometry(1.1,.17,1.62).rotateZ(-.36),-14.1,1.02,z)
  }
  const level=5.6
  for(let i=0;i<2;i++){
    const y=i*level
    a.box(pearl,6.2,5.91+y,-3.6,23.6,.489,27.56)
    a.box(warm,6.19,5.64+y,-3.6,23.67,.099,27.61)
    a.box(timber,6.17,5.53+y,-3.6,23.56,.129,27.51)
    a.box(glass,-2.73,3.1+y,-4.46,.05,5.31,25.02)
    a.box(glass,7.05,3.1+y,8.09,20,5.33,.034)
    a.box(windowGlow,10,3.08+y,-15.6,13.6,5.16,.15)
    a.box(windowGlow,16.8,3.09+y,-4.12,.12,5.21,23.4)
    for(let j=0;j<10;j++){
      a.box(bronze,-2.71,3.06+y,j*2.73-16.58,.152,5.21,.14)
      a.box(smoked,16.63,3.06+y,j*2.39-14.56,.153,5.21,.51)
      if(j<8)a.box(bronze,-2.77+j*2.78,3.06+y,8.08,.14,5.21,.164)
    }
    for(let j=0;j<8;j++)a.oval(warm,-3.94,5.43+y,8.07-j*3.17,.16,.069,.16)
    a.box(marble,11.55,3.08+y,1.26,2.18,5.93,13.28)
    a.box(smoked,10.38,3.08+y,1.28,.16,3.58,6.38)
    a.box(windowGlow,10.32,1.09+y,1.28,.09,.26,6.12)
    a.box(charcoal,2.14,.57+y,1.85,2.7,.52,7.43)
    a.box(alabaster,2.07,1.01+y,1.84,2.72,.49,7.43)
    a.box(alabaster,.83,1.53+y,1.84,.32,.9,7.39)
    a.box(marble,6.41,.71+y,1.38,1.93,.77,4.73)
    for(let j=0;j<7;j++) {
      const z=j*.76-10.28
      a.beam(chrome,5.8,y+5.42,z,5.8,y+3.17-Math.sin(j)*.67,z,.023)
      a.oval(warm,5.8,y+3.13-Math.sin(j)*.67,z,.31,.31,.31)
    }
  }
  for(const z of [-5.4,-1.6,2.22]){
    a.box(charcoal,-7.68,.52,z,2.4,.34,3.31)
    a.box(alabaster,-7.68,.86,z,2.36,.41,3.28)
    a.box(alabaster,-6.63,1.32,z,.39,.87,3.29)
  }
  a.box(glass,-17.28,.98,12.83,.109,1.39,9.76)
  a.box(glass,0,.98,17.62,34.52,1.39,.108)
  a.box(chrome,0,1.68,17.62,34.52,.048,.11)
  a.box(chrome,-17.28,1.68,12.83,.107,.048,9.76)
  return a.group()
}

function overpass() {
  const a=new Assembly()
  a.box(shell,0,4.48,-130,17.8,1.02,720)
  for(const side of [-1,1]){
    a.box(matlStone,8.63*side,5.23,-130,.54,.61,718)
    a.box(warm,8.31*side,5.49,-130,.048,.086,718)
    a.box(chrome,8.61*side,6.03,-130,.14,.095,718)
    a.box(ice,8.85*side,4.09,-130,.087,.073,718)
    a.box(pearl,7.91*side,5.012,-130,.143,.015,716)
    for(let i=0;i<133;i++){
      const z=196-i*4.5
      a.box(chrome,8.61*side,5.82,z,.149,.62,.144)
      a.box(pearl,4.01*side,5.012,z,.117,.015,2.18)
    }
    for(let i=0;i<17;i++){
      const z=177-31.5*i
      a.box(matlStone,6.5*side,1.5,z,1.92,5.18,2.89)
      if(side===1&&z<106&&z>48)continue
      a.beam(shell,8.59*side,5.2,z,8.58*side,12.05,z,.12)
      a.beam(shell,8.58*side,12.05,z,5.76*side,12.63,z,.12)
      a.beam(warm,6.87*side,12.25,z,5.74*side,12.51,z,.104)
    }
  }
  a.box(warm,0,5.012,-130,.09,.015,716)
  a.box(matlStone,379,.26,-174,250,1.94,820)
  a.box(warm,253.93,.85,-174,.12,.19,820)
  a.box(matlStone,-134,.26,-174,215,1.94,820)
  a.box(ice,-26.47,1.11,-174,.12,.097,820)
  a.box(matlStone,0,.26,-585,570,1.94,180)
  a.box(warm,0,.81,-494.95,570,.17,.12)
  return a.group()
}
const matlStone=mat(0x343037,.24,.62)

function reflectiveSurface(weather:Weather) {
  const plane=new Reflector(new T.PlaneGeometry(2300,2300),{
    multisample:0,textureWidth:720,textureHeight:448,clipBias:.00003,
    shader:{
      uniforms:{textureMatrix:{value:null},tDiffuse:{value:null},color:{value:null}},
      vertexShader:`
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vWorld;
      void main(){
        vUv=textureMatrix*vec4(position,1.);
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader:`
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
      `+film+'}'
    }
  })
  const material=plane.material as T.ShaderMaterial
  material.uniforms.uWind=weather.uWind
  material.uniforms.uNoise=weather.uNoise
  plane.rotation.x=-Math.PI/2
  return plane
}

function chase() {
  const lead=new T.Group(),second=new T.Group()
  const goldBody=mat(0xcd9059,.63,.186), secondBody=mat(0x445061,.55,.19)
  const glass=mat(0x070f16,.61,.18), dark=mat(0x191a1e,.31,.34)
  void getCar().then(src=>{
    src.updateMatrixWorld(true)
    const a=new Assembly()
    src.traverse(obj=>{
      if(!(obj instanceof T.Mesh) || obj.name.startsWith('Interior'))return
      const g=obj.geometry.clone().applyMatrix4(obj.matrixWorld)
      for(const name of Object.keys(g.attributes))if(name!=='normal'&&name!=='position')g.deleteAttribute(name)
      const name=(obj.material as T.Material).name
      const m=name.startsWith('Paint 1')?goldBody:name==='Glass'?glass:name==='Headlight'?ice:
        name==='Brakelight'?ruby:name==='Mirror'||name.startsWith('Rim')?chrome:dark
      a.add(m,g)
    })
    const body=a.group()
    body.rotation.y=Math.PI
    lead.add(body)
    const next=body.clone()
    for(const m of next.children) if(m instanceof T.Mesh&&m.material===goldBody)m.material=secondBody
    second.add(next)
  }).catch(()=>{ /* The harbor rail remains available if the optional vehicle asset is unavailable. */ })
  return {lead,second}
}

export function harbor(scene:T.Scene,weather:Weather) {
  const water=reflectiveSurface(weather)
  const ground=new T.Mesh(new T.PlaneGeometry(2600,2600),mat(0x093945,.72,.22))
  ground.position.y=-.14
  ground.rotation.x=-Math.PI/2
  const villa=terrace(),bridge=overpass(),yacht=vessel(),jet=aircraft()
  const {lead,second}=chase()
  const skyLight=new T.HemisphereLight(0xc6e0ff,0x65777d,.51)
  const fill=new T.DirectionalLight(0xc4deff,1.49)
  fill.position.set(-34,23,26)
  const rim=new T.DirectionalLight(0xffc481,2.27)
  rim.position.set(28,17,-35)
  const patio=new T.PointLight(0xffbb73,147,33,2)
  patio.position.set(135,88,-74)
  const lamp=new T.PointLight(0xfe9646,83,24,2)
  scene.add(ground,water,bridge,villa,yacht,jet,lead,second,skyLight,fill,rim,patio,lamp)
  villa.position.set(135,84,-74)
  yacht.position.set(62,0,35)
  yacht.rotation.y=-.36
  let quality=-1
  return (p:number,t:number,q:number) => {
    if(q!==quality){
      quality=q
      const size=[256,520,768][q]??520
      water.getRenderTarget().setSize(size,Math.ceil(size*.59))
    }
    const road=p<.218
    water.scale.x=road?16.84/2300:1
    water.position.y=road?5.002:0
    yacht.position.y=Math.sin(t*1.28)*.11
    yacht.rotation.x=Math.sin(t*.68)*.015
    yacht.rotation.z=Math.sin(t*.9)*.005
    jet.position.set(129+(p-.835)*617,108+36*(p-.76),-125-64*(p-.83))
    jet.rotation.set(-.17,.14,.076)
    jet.visible=p>.6
    jet.scale.setScalar(1.19)
    lead.visible=second.visible=p<.34
    lead.position.set(-1.88,5.025,147.3-p*311)
    second.position.set(2.1,5.026,128.35-p*276)
    lamp.position.set(-3.78,9.14,147.38-p*311)
    lamp.intensity=75+35*Math.sin(p*65)
  }
}
