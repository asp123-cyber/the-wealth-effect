import * as T from 'three'
import type { Context, Factory, Frame } from '../types'
import { drawdown, quote, tickers } from '../marketData'
import * as shader from './marketShaders'

const { lerp, smoothstep, degToRad } = T.MathUtils
const direction = new T.Vector3()
const upColor = new T.Color(.027, .85, .59), downColor = new T.Color(1, .046, .09)
const panicColor = new T.Color(1, .03, .012), amber = new T.Color(1, .48, .095)

function uniforms(context: Context) {
  return {
    uStudio: { value: context.env }, uGlow: { value: new T.Color() },
    uAspect: { value: 1 }, uPitch: { value: 0 }, uPixels: { value: 1 },
    uTime: { value: 0 }, uMove: { value: 0 }, uP: { value: 0 },
    uShock: { value: 0 }, uCrash: { value: 0 }, uTrack: { value: 0 },
    uMood: { value: 0 }, uTicker: { value: 0 },
  }
}

function seeds(count: number) {
  const result = new Float32Array(count)
  let n = 70109853
  for (let i = 0; i < count; i++) {
    n = (Math.imul(n,1664525)+1013904223) >>> 0
    result[i] = n / 4294967296
  }
  return result
}

// One batched draw for every body, wick and reflected candle in the skyline.
function periods(rows: number, mirror: boolean) {
  const attr = []
  for (let r=-3; r<rows; r++) for (let i=-56; i<56; i++) {
    attr.push(i, r, 1)
    if (mirror) attr.push(i, r, -1)
  }
  return attr
}

function instances(base: T.BufferGeometry, data: number[]) {
  const geometry = new T.InstancedBufferGeometry()
  geometry.index = base.index
  geometry.attributes = base.attributes
  geometry.setAttribute('aPeriod', new T.InstancedBufferAttribute(new Float32Array(data),3))
  geometry.instanceCount = data.length / 3
  return geometry
}

function bodies() {
  const base = new T.BoxGeometry().toNonIndexed()
  const copy = new T.BufferGeometry()
  for (const key of ['position', 'normal', 'uv']) {
    const { array, itemSize } = base.getAttribute(key)
    const a = new Float32Array(2*array.length)
    a.set(array)
    a.set(array, array.length)
    copy.setAttribute(key, new T.BufferAttribute(a,itemSize))
  }
  const count = base.getAttribute('position').count
  const wick = new Float32Array(2*count)
  wick.fill(1,count)
  copy.setAttribute('aWick', new T.BufferAttribute(wick,1))
  return copy
}

function ribbons() {
  const data = [0,0,0, 1,0,0, 2,0,0, 3,0,0]
  for(let j=1;j<12;j++) data.push(-1,j,0, 1,j,0, 2,j,0)
  return instances(new T.PlaneGeometry(112, 2, 448), data)
}

function tickerSymbols(scene: T.Scene, camera: T.PerspectiveCamera) {
  const ray = new T.Raycaster()
  const mouse = new T.Vector2()
  const spots = [[.18, .63, 12], [.61,.42,17], [-.14,.38,18], [.64,-.36,14], [-.10,-.43,16], [-.43,.6,22]]
  const labels = tickers.map((_,i) => {
    const canvas = document.createElement('canvas')
    canvas.width=384; canvas.height=112
    const g=canvas.getContext('2d')!
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const material = new T.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped:false })
    const mesh = new T.Mesh(new T.PlaneGeometry(1,1),material)
    mesh.userData.id=i
    mesh.renderOrder=10
    scene.add(mesh)
    let previous = ''
    function paint(f:Frame) {
      const { change, symbol } = quote(i,f.state.bull,f.p)
      const active=f.state.ticker===i
      const text=(change>0?'+':'')+change.toFixed(2)+'%'
      const key=text+active
      if (key===previous) return
      previous=key
      g.clearRect(0,0,384,112)
      g.save()
      g.translate(192,52)
      g.scale(3.7,1)
      const tint = g.createRadialGradient(0,0,0,0,0,52)
      tint.addColorStop(0,'rgba(2,7,8,.83)')
      tint.addColorStop(.68,'rgba(2,7,8,.69)')
      tint.addColorStop(1,'rgba(2,7,8,0)')
      g.fillStyle=tint
      g.fillRect(-52,-52,104,104)
      g.restore()
      g.shadowColor = 'rgba(0,0,0,.9)'
      g.shadowBlur = 20
      g.font='500 44px monospace'
      g.fillStyle=active?'#ffda99':'#f3fffb'
      g.fillText(symbol,67,69)
      g.font='400 39px monospace'
      g.fillStyle=change>=0?'#62f5b0':'#fc7d80'
      g.fillText(text,195,69)
      g.fillStyle=active?'#ffda99':'#d6f8f2'
      g.beginPath()
      g.arc(37,53,6,0,2*Math.PI)
      g.fill()
      g.strokeStyle=g.fillStyle
      g.lineWidth=1.5
      g.beginPath()
      g.arc(37,53,active?19:13,0,2*Math.PI)
      g.stroke()
      map.needsUpdate=true
    }
    return { mesh, paint }
  })
  function hit(x:number,y:number) {
    mouse.set(x,y)
    ray.setFromCamera(mouse,camera)
    for (const {mesh} of labels) if (mesh.visible && mesh.material.opacity>.2 && ray.intersectObject(mesh,false).length>0) return mesh.userData.id as number
    return -1
  }
  function update(f: Frame, t: number) {
    const compact = f.w < 780 || f.w/f.h < 1
    const unit=Math.tan(degToRad(camera.fov*.5))
    for(let i=0;i<labels.length;i++) {
      const {mesh,paint}=labels[i]
      const [x,y,d]=spots[i]
      const active=i===f.state.ticker
      mesh.visible = !compact || i===0 || i===1
      if(!mesh.visible) continue
      paint(f)
      const depth=d+.38*Math.cos(i*9+t*.5)
      const u=(compact ? -.35+i*.8 : x)+.023*Math.cos(i*4.+t*.4)-.015*f.x
      const v=(compact ? .49+i*.15 : y)+.021*Math.sin(i*9.+t*.5)-.012*f.y
      direction.set(u*depth*unit*camera.aspect,v*depth*unit,-depth)
      mesh.position.copy(direction.applyMatrix4(camera.matrixWorld))
      mesh.quaternion.copy(camera.quaternion)
      const pixels = T.MathUtils.clamp(f.w*.102,114,332)*(active?1.2:1)*Math.sqrt(14/depth)
      const size = 2*depth*unit*pixels/f.h
      mesh.scale.set(size,size*112/384,1)
      mesh.material.opacity=(active?1:.95)*smoothstep(f.p,0,.13)*(1.-smoothstep(f.p,.87,1.))
    }
  }
  return { update, hit }
}

// The luminous trace and the portfolio readout use the very same path. The
// endpoint is continuously interpolated, while previous samples stay fixed.
function shockGeometry() {
  const bars=48
  const rows=[1.5,-1.5,-4.5,-8]
  const pairs=(bars+1)*rows.length
  const positions=new T.BufferAttribute(new Float32Array(pairs*6),3).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array(pairs*4),2).setUsage(T.DynamicDrawUsage)
  const indices:number[]=[]
  for (let j=0;j<rows.length;j++) for(let i=0;i<bars;i++) {
    const a=2*(j*(bars+1)+i)
    indices.push(a,a+1,a+2,a+1,a+3,a+2)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',positions)
  geometry.setAttribute('uv',uv)
  geometry.setIndex(indices)
  function move(f:Frame,span:number,flare:T.Mesh) {
    const { p, state }=f
    const v=state.volatility/100
    const hScale=.14/(.44+.56*v)*(1.52-.52*smoothstep(p,0,.72))
    const baseline=8.8+.5*hScale*v*(22+50*smoothstep(p,0,.71))
    const scale=Math.min(1,f.w/f.h*.84+.28)
    const head=span*(.54+.072*Math.sin(8.*p))*scale
    const width=span*1.78*scale/Math.max(.21,p)
    for(let i=0;i<=bars;i++) {
      const time=Math.min(i/bars,p)
      const x=head+(time-p)*width
      const y=8.8+scale*(baseline-8.8+hScale*drawdown(time,state.volatility))
      for (let j=0;j<rows.length;j++) {
        const a=2*(j*(bars+1)+i)
        positions.setXYZ(a,x,y,rows[j])
        positions.setXYZ(a+1,x,y,rows[j])
        const u=1+time-p
        uv.setXY(a,u,-8)
        uv.setXY(a+1,u,2.1)
      }
      if(i===bars)flare.position.set(x,y,1.59)
    }
    positions.needsUpdate=uv.needsUpdate=true
  }
  return {geometry,move}
}

function makeScene(context:Context, falling:boolean) {
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(45,1,.1,240)
  const u=uniforms(context)
  const material=(vertexShader:string, fragmentShader:string, additive=false) => new T.ShaderMaterial({
    uniforms:u, vertexShader, fragmentShader,
    transparent:additive, blending:additive?T.AdditiveBlending:T.NormalBlending, depthWrite:!additive,
  })
  function attach<G extends T.BufferGeometry>(g:G,v:string,f:string,additive=false) {
    const obj=new T.Mesh(g,material(v,f,additive))
    obj.frustumCulled=false
    scene.add(obj)
    return obj
  }

  const sky=attach(new T.PlaneGeometry(2,2),shader.skyVert,shader.skyFrag)
  sky.material.depthWrite=false
  sky.renderOrder=-4
  const floor=attach(new T.PlaneGeometry(240,240),shader.floorVert,shader.floorFrag,true)
  floor.rotation.x=-Math.PI*.5
  const city=attach(instances(bodies(),periods(14,true)),shader.candleVert,shader.candleFrag)
  const shafts=attach(instances(new T.PlaneGeometry(1,1),periods(12,false)),shader.shaftsVert,shader.shaftsFrag,true)
  if (!falling) attach(ribbons(),shader.ribbonVert,shader.ribbonFrag,true)
  const shock=falling?shockGeometry():undefined
  const flare=shock?attach(new T.PlaneGeometry(13,5),shader.flareVert,shader.flareFrag,true):undefined
  if(shock) {
    const line=attach(shock.geometry,shader.shockVert,shader.shockFrag,true)
    line.material.side=T.DoubleSide
    line.material.forceSinglePass=true
    const shards=instances(new T.TetrahedronGeometry(1),Array.from(seeds(1500*3)))
    attach(shards,shader.debrisVert,shader.debrisFrag)
  }
  const labels=falling?undefined:tickerSymbols(scene,camera)
  const dustGeo=new T.BufferGeometry()
  dustGeo.setAttribute('position',new T.BufferAttribute(seeds(3900*3),3))
  const dust=new T.Points(dustGeo,material(shader.specksVert,shader.specksFrag,true))
  dust.frustumCulled=false
  scene.add(dust)

  const size=new T.Vector2()
  let mood=0, tick=0, previous=-1
  function update(f: Frame) {
    const {p,w,h,state}=f
    const motion=f.reduced?0:1
    const t=f.t*motion
    const steerX = motion*(f.show?.42*Math.sin(6*p):f.x)
    const steerY = motion*(f.show?.28*Math.sin(5*p):f.y)
    const ratio=w/h
    const flight=f.reduced ? .39:p
    const track=falling?0:42*(flight-.5)
    const blend = previous<0 || Math.abs(previous-p)>.2 || f.reduced ? 1:1-Math.exp(-6.8*f.dt)
    previous=p
    mood=lerp(mood,falling?-1:state.bull?1:-1,blend)
    tick=lerp(tick,state.ticker,blend)
    u.uPixels.value=context.renderer.getDrawingBufferSize(size).y
    u.uP.value=p
    u.uTicker.value=tick
    u.uTrack.value=track
    u.uAspect.value=ratio
    u.uTime.value=t
    u.uMove.value=t*.65+p*5*motion
    u.uMood.value=mood
    u.uCrash.value=falling?smoothstep(p,.012,.15):0
    u.uShock.value=falling?u.uCrash.value*state.volatility*.01:0
    if (falling) u.uGlow.value.copy(amber).lerp(panicColor,u.uCrash.value)
    else u.uGlow.value.copy(downColor).lerp(upColor,mood*.5+.5)
    camera.aspect=ratio
    camera.fov=46+8*smoothstep(1.3-ratio,0,1)
    camera.updateProjectionMatrix()
    if(!falling){
      const dolly=12.7+14*(1-smoothstep(flight,0,.32))+2.8*Math.sin(flight*6.28)-7.8*smoothstep(flight,.74,1)
      const pan=-6.1+9.6*smoothstep(flight,.19,.78)+steerX*1.4+.55*Math.sin(t*.39)
      const height=8.6+3.2*Math.cos(flight*8.)+.42*Math.cos(t*.53)+steerY*1.24
      const aim=7.5+.68*Math.sin(4.*flight)+steerY*.31
      camera.position.set(track+pan,height,dolly)
      camera.lookAt(track-(f.show?.35:Math.min(2.1,ratio*1.1))+steerX*.41,aim,0)
      camera.rotateZ(-.061*mood+.021*Math.sin(6.28*flight)+.011*steerX)
      u.uPitch.value=(height-aim)/dolly
    } else {
      const intensity=motion*u.uShock.value
      const shake=intensity*(.06+.19*Math.pow(Math.sin(flight*9.3),12))
      const fall= Math.sin(flight*Math.PI)
      const dolly=16.9+2.3*Math.sin(flight*5.5)-2.1*Math.cos(flight*9.6)
      const pan=3.6*Math.cos(flight*5.8)+steerX*2
      camera.position.set(pan,9.6+fall*1.42+steerY*1.6,dolly)
      camera.lookAt(steerX*.62+shake*Math.sin(21.*t),8.5+shake*Math.sin(28.*t),0)
      camera.rotateZ((.072*fall+.029*Math.sin(flight*30.)+.017*Math.sin(8.*t))*intensity)
      u.uPitch.value=(camera.position.y-8.5)/dolly
      shock!.move(f, ratio*(dolly-1.5)*Math.tan(degToRad(camera.fov*.5)),flare!)
    }
    camera.updateMatrixWorld()
    labels?.update(f,t)
    dustGeo.setDrawRange(0,[1200,2700,3900][f.quality])
    city.geometry.instanceCount=224*[9,14,17][f.quality]
    shafts.geometry.instanceCount=112*[7,12,15][f.quality]
  }
  return {
    scene,camera,update,
    hover:(x:number,y:number)=>(labels?.hit(x,y)??-1)>=0,
    pick:(x:number,y:number,state:Frame['state'])=>{
      const i=labels?.hit(x,y)??-1
      if(i<0)return false
      state.ticker=i
      return true
    }
  }
}

const market: Factory = context=>makeScene(context,false)
export default market
export const crash: Factory = context=>makeScene(context,true)
