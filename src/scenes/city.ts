import * as T from 'three'
import type {Factory, Frame} from '../types'
import {atmosphere,clouds,district,embers,sky} from './citySky'

import { harbor } from './cityPort'

const smooth=T.MathUtils.smoothstep

function rail(...coords:number[][]) {
  const curve = new T.CatmullRomCurve3(coords.map((v)=>new T.Vector3(...v)),false,'catmullrom',.42)
  return (p:number) => curve.getPoint(T.MathUtils.clamp(p,0,1))
}

function lens(camera:T.PerspectiveCamera,frame:Frame,angle:number) {
  camera.aspect=frame.w/frame.h
  camera.fov=angle + 25*Math.max(0,1.37-camera.aspect)
  camera.updateProjectionMatrix()
}

export const ascent:Factory = () => {
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(55,1,.45,3950)
  const weather=atmosphere(true)
  sky(scene,weather)
  district(scene,weather)
  const floor=new T.Mesh(new T.PlaneGeometry(2900,2800),new T.MeshBasicMaterial({color:0x633329}))
  floor.rotation.x=-Math.PI/2
  scene.add(floor)
  clouds(scene,weather)
  embers(scene,weather)
  const sweep=rail([0,18,270],[5,139,176],[-7,292,66],[2,426,-10],[17,486,-82],[26,513,-164])
  return { scene,camera,update(f) {
    const {p,x,y,reduced}=f, t=reduced?0:f.t
    weather.uWind.value=t
    const rise=smooth(p,.22,.85)
    weather.uRise.value=rise
    weather.uSun.value.set(.108,-.114+.17*rise,-1).normalize()
    camera.position.copy(sweep(p))
    camera.position.x+=8*x
    camera.position.y+=5*y
    const elevation=.31-.283*smooth(p,.025,.55)+.155*smooth(p,.5,.89)
    camera.rotation.set(elevation+y*.038, .14*Math.sin(p*6.28)*(1.-p)-.076*x, .058*Math.sin(p*7)*(1.-p),'YXZ')
    lens(camera,f,56-10*rise)
  }}
}

const city:Factory = ({env})=>{
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(55,1,.16,3950)
  scene.environment=env
  scene.environmentIntensity=.26
  const weather = atmosphere(false)
  sky(scene,weather)
  district(scene,weather)
  const port=harbor(scene,weather)
  const sweep=rail([-2,6.04,154],[-.6,6.4,123],[5.1,9.25,95],[14,7.7,71],[31,6.4,67],
    [59,9.1,65],[88,26,44],[102,56,3],[110,85,-40],[117,87,-53],[121,89,-73])
  const gaze=rail([-.64,6.82,145],[-1.19,6.68,113],[9,9.65,82],[54,9.6,36],[62,9.2,37],
    [67,9.68,34],[100,22,-16],[126,78,-69],[130,87,-69],[127,89,-78],[126,91,-107])
  return { scene,camera,update(f) {
    const {p,x,y,reduced}=f, t=reduced?0:f.t
    weather.uWind.value=t
    camera.position.copy(sweep(p))
    port(p,t,f.quality)
    const free=smooth(p,.12,.21)
    const panorama=(1-smooth(f.w/f.h,.48,1.38))*smooth(p,.207,.32)*(1.-smooth(p,.41,.58))
    camera.position.z+=panorama*43
    camera.position.y+=panorama*5
    camera.position.x+=x*(.63+1.2*free)
    camera.position.y+=y*(.18+.93*free)
    const target=gaze(p)
    target.y+=y*(.8+2*free)+.12*Math.sin(t*.54)
    target.x+=x*(1.34+3*free)
    camera.lookAt(target)
    lens(camera,f,54-8*smooth(p,.21,.37)+10*smooth(p,.49,.72))
  }}
}
export default city
