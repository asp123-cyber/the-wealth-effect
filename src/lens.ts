import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import type { Chapter, Frame } from './types'

const vertexShader = /*glsl*/`
varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
`
/**
 * One downsampled highlight pyramid, then a full-resolution composite. All
 * optical operations happen in scene-linear space, before the display curve.
 */
export class Lens {
  private buffer = new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType, depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  private next = new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
  private pyramid = new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:false
  })
  private u = {
    picture:{value:this.buffer.texture},depth:{value:this.buffer.depthTexture},
    glow:{value:this.pyramid.texture},incoming:{value:this.next.texture},blend:{value:0},
    nearFar:{value:new T.Vector2()},pixel:{value:new T.Vector2()},
    aperture:{value:0},focus:{value:1},ao:{value:0},bloom:{value:.08},
    time:{value:0},shock:{value:0}
  }
  private threshold = new FullScreenQuad(new T.ShaderMaterial({
    uniforms:{picture:this.u.picture,pixel:this.u.pixel},depthWrite:false,depthTest:false,
    vertexShader, fragmentShader:/*glsl*/`
      varying vec2 v;
      uniform sampler2D picture;
      uniform vec2 pixel;
      vec3 bright(vec2 offset) {
        vec3 c=texture2D(picture,v+offset*pixel*.81).rgb;
        return min(vec3(5.),c)*smoothstep(.31,1.37,max(c.r,max(c.g,c.b)));
      }
      void main(){
        vec3 collected=bright(vec2(-1,-1))+bright(vec2(1,-1))+bright(vec2(-1,1))+bright(vec2(1,1));
        gl_FragColor=vec4(.25*collected,1.);
      }`
  }))
  private finish = new FullScreenQuad(new T.ShaderMaterial({
    uniforms:this.u,depthWrite:false,depthTest:false,
    vertexShader,fragmentShader:/*glsl*/`
      varying vec2 v;
      uniform sampler2D picture, depth, glow, incoming;
      uniform vec2 nearFar, pixel;
      uniform float aperture,focus,ao,bloom,blend,time,shock;
      float zAt(vec2 uv){
        float z=texture2D(depth,uv).x;
        return nearFar.x*nearFar.y/mix(nearFar.y,nearFar.x,z);
      }
      float noise(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      vec3 halo(vec2 st, float mip) {
        vec2 d=pixel*1.6*exp2(mip);
        return .25*(textureLod(glow,st+d,mip).rgb+textureLod(glow,st-d,mip).rgb
          +textureLod(glow,st+d*vec2(-1.,1.),mip).rgb+textureLod(glow,st+d*vec2(1.,-1.),mip).rgb);
      }
      void main(){
        vec2 st=v;
        float grain=noise(gl_FragCoord.xy+floor(time*24.));
        st.x+=sin(st.y*71.+time*39.)*shock*.003;
        float z=zAt(st);
        float coc=clamp((abs(1.-focus/max(.01,z))-.21)*aperture,0.,4.2);
        vec3 col=texture2D(picture,st).rgb;
        if(z<nearFar.y*.997&&(ao>0.||coc>.1)){
          float occlusion=0.;
          vec3 soft=col;
          float radius=clamp(.0033/pixel.y,2.,12.);
          vec2 n=vec2(.951,.309);
          for(int i=0;i<8;i++){
            n=mat2(-.737,.676,-.676,-.737)*n;
            float dist=.35+.085*float(i);
            float dz=1.-zAt(st+n*pixel*radius*dist)/z;
            occlusion+=smoothstep(.002,.033,dz)*(1.-smoothstep(.068,.21,dz));
            if(coc>.1)soft+=texture2D(picture,st+n*pixel*coc*dist).rgb;
          }
          if(coc>.1)col=mix(col,soft/9.,smoothstep(.1,1.35,coc));
          col*=1.-ao*occlusion*.125;
        }
        col+=bloom*(.55*halo(st,1.)+.64*halo(st,2.8)+.57*halo(st,4.5));
        if(blend>0.){
          vec2 p=st-.5;
          float vignette=dot(p,p);
          float amt=smoothstep(.0,1.,blend+(blend-blend*blend)*(.15-vignette)*2.);
          vec3 inc=texture2D(incoming,p*(.962+.038*blend)+.5).rgb;
          col=mix(col,inc,amt);
        }
        gl_FragColor=vec4(max(col,vec3(0.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(grain-.5)*.011;
      }`
  }))

  constructor(private r:T.WebGLRenderer) {}

  async compile(chapters: Chapter[]){
    this.r.setRenderTarget(this.buffer)
    try {
      await Promise.all(chapters.map(c=>this.r.compileAsync(c.scene,c.camera)))
    } finally {
      this.r.setRenderTarget(null)
    }
  }

  render(c:Chapter,idx:number,f:Frame,next?:Chapter,blend=0) {
    const {width:w,height:h}=this.r.domElement
    const samples=f.quality===2&&w*h<5000000?2:0
    if(this.buffer.samples!==samples){this.buffer.dispose();this.buffer.samples=samples}
    this.buffer.setSize(w,h)
    this.pyramid.setSize(Math.ceil(w/3),Math.ceil(h/3))
    const u=this.u
    u.pixel.value.set(1/w,1/h)
    u.nearFar.value.set(c.camera.near,c.camera.far)
    u.time.value=f.t
    u.blend.value=next?blend:0
    u.shock.value=idx===7&&!f.reduced?f.state.volatility*.01*Math.pow(Math.sin(11*f.p),8):0
    u.bloom.value=[.087,.083,.067,.13,.088,.18,.089,.095,.11][idx]
    u.focus.value=[5,7,14,6,8,32,20,15,800][idx]
    u.aperture.value=idx===1?2.85:idx===5?.36:0
    u.ao.value=[0,0,0,.48,.58,.43,.29,0,.22][idx]
    this.r.setRenderTarget(this.buffer)
    this.r.render(c.scene,c.camera)
    this.r.setRenderTarget(this.pyramid)
    this.threshold.render(this.r)
    if(next){
      this.next.setSize(w,h)
      this.r.setRenderTarget(this.next)
      this.r.render(next.scene,next.camera)
    }
    this.r.setRenderTarget(null)
    this.finish.render(this.r)
  }
  release(){
    this.buffer.dispose()
    this.next.dispose()
    this.pyramid.dispose()
  }
}
