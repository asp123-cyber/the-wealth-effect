import type { Group } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

let car: Promise<Group> | undefined

/** One decode, shared geometry and textures. Clone the group and any materials to be edited. */
export function getCar(): Promise<Group> {
  return car ??= new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(import.meta.env.BASE_URL + 'assets/concept.glb')
    .then(asset => asset.scene)
}
