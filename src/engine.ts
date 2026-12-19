import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import type { Chapter, Context, Frame, Factory } from './types'
import opening from './scenes/opening'
import { Lens } from './lens'

const modules: Array<()=>Promise<Factory>> = [
  async () => opening,
  () => import('./scenes/storm').then(m=>m.default),
  () => import('./scenes/market').then(m=>m.default),
  () => import('./scenes/showroom').then(async m=>{ await m.ready; return m.default }),
  () => import('./scenes/vault').then(m=>m.default),
  () => import('./scenes/city').then(m=>m.default),
  () => import('./scenes/growth').then(m=>m.default),
  () => import('./scenes/market').then(m=>m.crash),
  () => import('./scenes/city').then(m=>m.ascent)
]

const clamp = T.MathUtils.clamp
export const settings=['Auto','Low','Medium','High']

export class Engine {
  private ctx:Context
  private renderer:T.WebGLRenderer
  private lens:Lens
  private gl:WebGL2RenderingContext
  private light?:Promise<void>
  private pending=new Map<number,Promise<void>>()
  private banknotes:Promise<void>
  private lastQuality=-1
  private sample=0
  private sum=0
  private previous=-1
  private step=1
  private completed: WebGLSync|null=null
  private lastFrozen=''
  private drawTime=0
  chapters:Chapter[]=[]
  software:boolean
  full:boolean
  setting=0
  adaptive:number

  constructor(canvas:HTMLCanvasElement) {
    // The HDR pass takes care of multisampling. Avoid multisampling the full
    // display buffer too, especially on integrated or software renderers.
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'})
    if(!gl)throw Error('WebGL 2 unavailable')
    this.gl=gl
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    this.software=/SwiftShader|llvmpipe|software/i.test(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'')
    this.full=!!gl.getExtension('EXT_color_buffer_float')
    const r=this.renderer=new T.WebGLRenderer({canvas,context:gl,alpha:false,antialias:false})
    r.toneMapping=T.ACESFilmicToneMapping
    r.outputColorSpace=T.SRGBColorSpace
    r.setClearColor(0x050606)
    this.adaptive=this.software?0:matchMedia('(pointer: coarse)').matches?1:2
    this.lens=new Lens(r)
    const ctx=this.ctx={renderer:r,env:new T.Texture(),front:new T.Texture(),back:new T.Texture()}
    this.banknotes=Promise.all((['front','back'] as const).map(async name=>{
      const map=await new T.TextureLoader().loadAsync('./assets/'+name+'.webp')
      map.colorSpace=T.SRGBColorSpace
      map.anisotropy=this.software?2:Math.min(8,r.capabilities.getMaxAnisotropy())
      ctx[name]=map
    })).then(()=>{})
  }

  private lighting(){
    return this.light??=new HDRLoader().loadAsync('./assets/studio.hdr').then(tex=>{
      if(this.software){
        // Average radiance in linear space before prefiltering the environment.
        // A smaller cubemap speeds up the first frame on CPU renderers.
        const source=tex.image.data as Uint16Array
        const width=tex.image.width/4,height=tex.image.height/4
        const data=new Uint16Array(width*height*4)
        for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(let k=0;k<4;k++){
          let sum=0
          for(let j=0;j<4;j++)for(let i=0;i<4;i++)
            sum+=T.DataUtils.fromHalfFloat(source[((4*y+j)*4*width+4*x+i)*4+k])
          data[(y*width+x)*4+k]=T.DataUtils.toHalfFloat(sum/16)
        }
        tex.image={data,width,height}
        tex.needsUpdate=true
      }
      tex.mapping=T.EquirectangularReflectionMapping
      this.ctx.env=tex
    })
  }

  load(i:number):Promise<void>{
    if(i<0||i>=modules.length)return Promise.resolve()
    const started=this.pending.get(i)
    if(started)return started
    const task=Promise.all([modules[i](),this.banknotes,i>=2?this.lighting():null])
      .then(([factory])=>{ this.chapters[i]=factory(this.ctx) })
      .catch(e=>{this.pending.delete(i);throw e})
    this.pending.set(i,task)
    return task
  }

  async prepare(){
    await Promise.all(modules.map((_,i)=>this.load(i)))
    // Pre-link shaders before starting the 108-second clock.
    if(this.gl.getExtension('KHR_parallel_shader_compile')){
      if(this.full&&this.quality>0)await this.lens.compile(this.chapters)
      else await Promise.all(this.chapters.map(c=>this.renderer.compileAsync(c.scene,c.camera)))
    }
  }

  get quality(){return this.setting===0?this.adaptive:this.setting-1}

  setSetting(n:number){
    this.setting=n
    this.step=1
    this.sum=this.sample=0
  }
  private adapt(f:Frame,index:number){
    if(this.previous!==index) {
      this.sum=this.sample=0
      this.previous=index
      this.step=1
    }
    if(this.setting!==0||f.reduced||this.software||f.dt<=0||f.dt>.15)return
    this.sum+=f.dt
    this.sample++
    if(this.sample<48)return
    const fps=this.sample/this.sum
    if(fps<42){
      if(this.adaptive>0)this.adaptive--
      else this.step=Math.max(.62,this.step*.85)
    } else if(fps>57) {
      if(this.step<1)this.step=Math.min(1,this.step+.12)
      else if(this.adaptive<2 && !matchMedia('(pointer:coarse)').matches)this.adaptive++
    }
    this.sum=this.sample=0
  }

  draw(i:number,f:Frame) {
    const frozen=f.reduced||(f.show&&f.dt===0)
    const key=frozen?JSON.stringify([i,f.w,f.h,f.p,f.state,f.quality,f.show,f.reduced]):''
    if(frozen&&this.lastFrozen===key)return true
    // Keep UI and audio clocks live instead of building up a long queue of
    // obsolete frames on a software GPU. Never wait synchronously for a fence.
    if(this.software && this.completed){
      const status=this.gl.clientWaitSync(this.completed,0,0)
      if(status===this.gl.TIMEOUT_EXPIRED)return false
      this.gl.deleteSync(this.completed)
      this.completed=null
    }
    this.lastFrozen=key
    const now=performance.now()
    if(!frozen&&this.software)f.dt=Math.min(.3,(now-this.drawTime)*.001)
    this.drawTime=now
    const c=this.chapters[i]
    const {w,h,quality:q}=f
    const budget=q===2?8294400:q===1?2457600:this.software?(i===0?1250000:470000):1260000
    const ratio=Math.min(Math.sqrt(budget/(w*h)),devicePixelRatio,[1.15,1.5,2][q])*this.step
    const width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio))
    const r=this.renderer
    if(r.domElement.width!==width||r.domElement.height!==height)r.setSize(width,height,false)
    if(this.lastQuality>0&&q===0)this.lens.release()
    this.lastQuality=q
    c.update(f)
    if(f.reduced && i===4)c.update(f)
    if(q>0&&this.full) {
      const blend=f.reduced?0:clamp((f.p-.923)/.077,0,1)
      const next=blend>0?this.chapters[i+1]:undefined
      if(next)next.update({...f,p:0})
      this.lens.render(c,i,f,next,blend)
    } else r.render(c.scene,c.camera)
    if(this.software){
      this.completed=this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      this.gl.flush()
    }
    this.adapt(f,i)
    return true
  }
}
