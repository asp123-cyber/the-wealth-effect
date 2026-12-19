import * as T from 'three'

export const seed = (x: number) => () => ((x = Math.imul(1664525, x) + 1013904223 | 0) >>> 0) / 4294967296

// Seamless turbulence for clouds, ripples & atmospheric reflections. Generate once per
// world rather than evaluating several octaves of value noise on every pixel.
let noise: T.DataTexture | undefined
export function turbulence() {
  if (noise) return noise
  const dim = 512, data = new Uint8Array(dim * dim * 4), rand = seed(83)
  const wave = new Float32Array(dim * dim)
  const curve = (v: number) => v*v*(3 - 2*v)
  const lerp = (a:number, b:number, p:number) => a + (b-a) * p
  for (let period = 8; period <= dim; period *= 2) {
    const amp = Math.pow(8 / period, 0.78)
    const grids = Float32Array.from({length: period ** 2}, () => rand() - .5)
    for (let i=0; i<wave.length; ++i) {
      const x = i % dim * period / dim, y = Math.floor(i / dim) * period / dim
      const x0 = Math.floor(x), x1 = (x0+1)%period, y0 = Math.floor(y)*period, y1 = (y0+period)%grids.length
      const t = curve(x-x0)
      wave[i] += amp * lerp(lerp(grids[y0+x0],grids[y0+x1], t),lerp(grids[y1+x0], grids[y1+x1], t), curve(y - Math.floor(y)))
      if (period === 8) data[4*i+1] = 128+230*wave[i]
    }
  }
  for (let i=0; i<wave.length; ++i) {
    data[4*i] = T.MathUtils.clamp(128 + 176*wave[i],0,255)
    data[4*i+2] = 255*rand()
    data[4*i+3] = 255
  }
  noise = new T.DataTexture(data, dim, dim)
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.minFilter = T.LinearMipMapLinearFilter
  noise.magFilter = T.LinearFilter
  noise.generateMipmaps = true
  noise.needsUpdate = true
  return noise
}

export function atmosphere(dawn:boolean) {
  return {
    uWind: {value: 0},
    uDawn: {value: +dawn},
    uRise: {value: 0},
    uSun: {value: new T.Vector3(.68, .3, -.82).normalize()},
    uNoise: {value: turbulence()}
  }
}
export type Weather = ReturnType<typeof atmosphere>

export const film = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
const uniforms = `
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
`
export function sky(scene:T.Scene, weather:Weather) {
  const mesh = new T.Mesh(new T.SphereGeometry(3100, 48, 24),new T.ShaderMaterial({
    uniforms:weather,side:T.BackSide, depthWrite:false,
    vertexShader:`
    varying vec3 vRay;
    void main() {
      vRay = position;
      gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z = gl_Position.w;
    }`,
    fragmentShader: uniforms + `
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
    ` + film + '}'
  }))
  mesh.renderOrder = -10
  mesh.frustumCulled=false
  scene.add(mesh)
}

// A tower is a stack of polygonal lofts. Facades share one material and one draw
// call, including window relief, illuminated crown bands & the moving glints.
export function district(scene:T.Scene, weather:Weather) {
  const dusk = !weather.uDawn.value, random = seed(2344)
  const pos:number[]=[], uv:number[]=[], idx:number[]=[], style:number[]=[]
  const beacons: number[]=[]
  const add = (x:number,y:number,z:number,u:number,v:number,a:number,b:number,id:number,kind:number) => {
    pos.push(x,y,z)
    uv.push(u,v)
    style.push(a,b,id,kind)
  }
  function tier(x:number,z:number,y:number,width:number,depth:number,h:number,tw:number,td:number,sides:number,angle:number,id:number,kind:number,cap:boolean) {
    const verts: number[][]=[]
    if(sides===4) {
      const bevel=.14
      verts.push([1-bevel,1],[-1+bevel,1],[-1,1-bevel],[-1,-1+bevel],[-1+bevel,-1],[1-bevel,-1],[1,-1+bevel],[1,1-bevel])
    } else {
      for(let i=0;i<sides;i++) verts.push([Math.cos(i/sides*Math.PI*2),Math.sin(i/sides*Math.PI*2)])
    }
    const c=Math.cos(angle)*.5,s=Math.sin(angle)*.5
    const ring = (w:number,d:number) => verts.map(([a,b])=>[x+a*w*c-b*d*s,z+a*w*s+b*d*c])
    const floor=ring(width,depth), roof=ring(tw,td)
    for(let i=0;i<floor.length;i++) {
      const j=(i+1)%floor.length, a=floor[i], b=floor[j], at=roof[i],bt=roof[j]
      const off=pos.length/3
      const w=Math.hypot(a[0]-b[0],a[1]-b[1])
      add(a[0],y,a[1],0,0,w,h,id,kind)
      add(b[0],y,b[1],w,0,w,h,id,kind)
      add(at[0],y+h,at[1],0,h,w,h,id,kind)
      add(bt[0],y+h,bt[1],w,h,w,h,id,kind)
      idx.push(off,off+2,off+1,off+1,off+2,off+3)
    }
    if(cap) {
      const off=pos.length/3
      for(const [rx,rz] of roof) add(rx,y+h,rz,rx-x,rz-z,tw,td,id,-1)
      for(let i=1;i<roof.length-1;i++) idx.push(off,off+i+1,off+i)
    }
  }
  function build(x:number,z:number,h:number,w:number,d:number,form=0,bearing=0) {
    const id=random()*500
    const classic=form===0, round=form===1, needle=form===2, crown=form===3
    const sides=round?14:4
    const levels=classic?1:needle?5:crown?3:2
    const ratio=needle?.77:crown?.895:.948
    const topScale=needle?.91:crown?.975:1
    const yStep=needle?[.53,.19,.132,.09,.058]:classic?[1]:crown?[.76,.15,.09]:[.88,.12]
    let y=0, width=w, depth=d
    const theme=Math.floor(random()*5)
    for(let i=0;i<levels;i++) {
      const th=yStep[i]*h
      const tw=width*topScale, td=depth*topScale
      tier(x,z,y,width,depth,th,tw,td,sides,bearing,id,i===levels-1&&!classic&&random()<.50?5:theme,true)
      width=tw*ratio
      depth=td*ratio
      y+=th
    }
    if(h>80 && !(x===135 && z===-74)) {
      const height = Math.min(width, 22)*(.07+random()*.26)
      tier(x,z,y,width*.64,depth*.68,height,width*.64,depth*.68,sides,bearing,id,6,true)
      y+=height
      if(needle || (h>170 && random()<.31)) {
        const mast = h*(needle?.21:.09)
        tier(x,z,y,width*.25,depth*.25,mast*.39,1.5,1.5,6,0,id,7,false)
        tier(x,z,y+mast*.39,.93,.93,mast*.61,.13,.13,5,0,id,7,false)
        beacons.push(x,y+mast,z)
      } else if(random()<.62) beacons.push(x+width*.3,y,z+depth*.3)
    }
  }
  if(dusk) {
    // Shoreline wraps around an inlet on three sides, with an open flight path
    // behind the terrace and two contrasting landmark silhouettes.
    for(let ix=-10;ix<13;ix++) for(let iz=4;iz>=-14;iz--) {
      if(ix<-4&&iz>-6) continue
      const x=ix*60+random()*10, z=iz*60+random()*10
      if (x>-37 && x<261 && z>-510) continue
      if (x>242 && x<425 && z>-292 && z<-95) continue
      if (x<-100 && z>124) continue
      const distance=Math.hypot(x-85,z+50)
      let h=(32+Math.pow(random(),1.86)*225)*(.82+Math.min(distance/660,1))
      if(z>-240&&z<-86&&x>-225&&x<260) h=Math.min(h,80)
      if(x<0&&x>-72) h=Math.min(h,45+random()*100)
      if(x>240&&x<310) h=.29*h
      build(x,z,h,19+random()*23,19+random()*23,Math.floor(random()*4),random()*.34)
    }
    build(311,-195,244,51,48,2,.15)
    build(381,-211,180,46,47,1)
    build(280,-248,152,39,43,3,.2)
    build(353,-114,125,50,40,0,-.14)
    build(135,-74,83.98,34,35,0)
  } else {
    for(let ix=-12;ix<=12;ix++) for(let iz=4;iz>=-18;iz--) {
      if (iz>0&& Math.abs(ix)>4) continue
      const x=ix*72+random()*14, z=iz*72+random()*13
      if(Math.abs(ix)<=1 && z>-450)continue
      const size=21+random()*30
      const h=(random()**1.6*337+90)*(.91+Math.min(.52,Math.abs(z)/1500))
      build(x,z,h*(z<-457&&Math.abs(x+z*.115)<120?.67:1),size,21+random()*30,Math.floor(random()*4),random()*1.45-.56)
    }
    build(-53,189,317,40,51,3,.4)
    build(62,121,379,45,48,1)
    build(-44,63,358,35,50,0,.24)
    build(55,4,376,37,39,3,.42)
    build(-54,-116,386,45,53,2,.32)
    build(-94,-389,464,47,55,2,-.28)
    build(109,-342,426,46,60,3,-.2)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('style',new T.Float32BufferAttribute(style,4))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const towers=new T.Mesh(geo, new T.ShaderMaterial({
    uniforms:weather,
    vertexShader:`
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
    `,
    fragmentShader: uniforms + `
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
    ` + film + '}'
  }))
  scene.add(towers)
  const lights = new T.BufferGeometry()
  lights.setAttribute('position',new T.Float32BufferAttribute(beacons,3))
  scene.add(new T.Points(lights,new T.ShaderMaterial({
    uniforms:weather,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
    uniform float uWind;
    varying float vFlash;
    void main() {
      vFlash=.22+smoothstep(.83,.99,cos(uWind*4.+position.x));
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      gl_PointSize=clamp(2300./gl_Position.w,2.,29.);
    }`,
    fragmentShader:`
    varying float vFlash;
    void main() {
      float radius = length(gl_PointCoord-.5);
      gl_FragColor=vec4(1.,.039,.008,(exp(-radius*7.)+.94*exp(-radius*31.))*vFlash);
    }` })))
}

// Staggered strata of backlit mist. The near stratum is in the camera's path,
// so the towers disappear into a golden whiteout just before the reveal.
export function clouds(scene:T.Scene,weather:Weather) {
  const mat = new T.ShaderMaterial({
    uniforms: weather,
    vertexShader:`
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
    `,
    fragmentShader: uniforms + `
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
      `+film+'}',
    transparent:true,depthWrite:false
  })
  const geo = new T.InstancedBufferGeometry()
  const quad = new T.PlaneGeometry(2,2)
  geo.setIndex(quad.index)
  geo.setAttribute('position',quad.getAttribute('position'))
  const cells:number[]=[]
  const r=seed(381)
  for(let i=0;i<16;i++) {
    const z=-1350+i*97
    const spread = 345-.135*z
    for(let j=-2;j<=2;j++) {
      cells.push((j+r()-.5)*spread*.75,267+r()*72,z,132+r()*spread*.52)
    }
  }
  geo.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(cells),4))
  geo.instanceCount=cells.length/4
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false
  mesh.renderOrder=2
  scene.add(mesh)
}

export function embers(scene:T.Scene,weather:Weather) {
  const g=new T.BufferGeometry()
  const rand=seed(9)
  const p=Float32Array.from({length: 1700*3}, () => (rand()-.5)*80)
  g.setAttribute('position',new T.BufferAttribute(p,3))
  const dust=new T.Points(g,new T.ShaderMaterial({
    uniforms:weather,
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`
      varying float vOpacity;
      uniform float uWind,uRise;
      void main() {
        vec3 p=mod(position-cameraPosition+40.+vec3(uWind*.33,uWind*.89,0.),80.)-40.;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
        vOpacity=(.52+.36*sin(position.x*81.+uWind))*uRise*(1.-smoothstep(28.,40.,length(p)));
        gl_PointSize=clamp(92./gl_Position.w,2.,34.);
      }`,
    fragmentShader:`
      varying float vOpacity;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.68,.23,vOpacity*(.78*exp(-d*7.)+1.-smoothstep(.01,.136,d)));
      }`
  }))
  dust.frustumCulled=false
  dust.renderOrder=5
  scene.add(dust)
}
