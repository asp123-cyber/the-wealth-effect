import type * as THREE from 'three'

export interface State {
  bull: boolean
  ticker: number
  paint: number
  studio: number
  artifact: number
  principal: number
  annual: number
  rate: number
  years: number
  volatility: number
}
export interface Frame {
  p: number // local chapter position 0..1. Interactive chapter jumps land at ~0.32
  t: number // elapsed time in seconds
  dt: number
  x: number // normalized pointer -1..1, right is positive
  y: number // normalized pointer -1..1, up is positive
  down: boolean
  w: number // viewport CSS px
  h: number
  quality: number // 0 lite, 1 standard, 2 high
  reduced: boolean
  show: boolean // 16:9 playback
  state: State
}
export interface Chapter {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  update(f: Frame): void // always set camera aspect and call updateProjectionMatrix here
  pick?(x:number, y:number, state:State): boolean // on click, mutate state if hit
  hover?(x:number, y:number): boolean
}
export interface Context {
  renderer: THREE.WebGLRenderer
  env: THREE.Texture // HDR equirectangular reflection map
  front: THREE.Texture // dollar face
  back: THREE.Texture // dollar reverse
}
export type Factory = (ctx: Context) => Chapter
