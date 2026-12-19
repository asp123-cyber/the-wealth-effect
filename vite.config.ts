import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  optimizeDeps: {
    include:['three','three/addons/loaders/GLTFLoader.js','three/addons/libs/meshopt_decoder.module.js',
      'three/addons/objects/Reflector.js','three/addons/loaders/HDRLoader.js',
      'three/addons/utils/BufferGeometryUtils.js','three/addons/postprocessing/Pass.js',
      'three/addons/geometries/RoundedBoxGeometry.js', 'gsap','gsap/ScrollTrigger']
  },
  build: {
    target: 'es2022',
    rollupOptions: {output:{ manualChunks(id){
      if(id.includes('/node_modules/three/build/'))return 'three'
      if(id.includes('/node_modules/gsap/'))return 'motion'
    }}}
  }
})
