import {
  WebGLRenderer,
  BufferGeometry,
  ShaderMaterial,
  Points,
  Scene,
  Camera,
  AdditiveBlending,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Vector4,
} from 'three'
import vertexShader from './tree.vert?raw'
import fragmentShader from './tree.frag?raw'
import { sample, type Frame } from './shape'

export function createGPU(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true })
  if (!context) throw Error('WebGL2')
  const renderer = new WebGLRenderer({ canvas, context, alpha: true })
  const scene = new Scene(),
    camera = new Camera()
  const geometry = new BufferGeometry()
  const buffer = new InterleavedBuffer(sample(40000), 8)
  geometry.setAttribute('position', new InterleavedBufferAttribute(buffer, 3, 0))
  geometry.setAttribute('kind', new InterleavedBufferAttribute(buffer, 1, 3))
  geometry.setAttribute('attr', new InterleavedBufferAttribute(buffer, 4, 4))
  const viewport = new Vector4(),
    anim = new Vector4(),
    scale = new Vector4()
  const material = new ShaderMaterial({
    uniforms: { viewport: { value: viewport }, anim: { value: anim }, scale: { value: scale } },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const tree = new Points(geometry, material)
  tree.frustumCulled = false
  scene.add(tree)
  let failed = false
  renderer.debug.onShaderError = () => {
    failed = true
  }
  return {
    draw(frame: Frame, count: number) {
      const { width, height, ratio, cx, top, h, angle, gather, time, tip, fade } = frame
      const w = Math.round(width * ratio),
        y = Math.round(height * ratio)
      if (w !== canvas.width || y !== canvas.height) renderer.setSize(w, y, false)
      viewport.set(width, height, cx, top)
      anim.set(angle, gather, time, tip)
      scale.set(h, ratio, fade, frame.stretch)
      geometry.setDrawRange(0, count)
      renderer.render(scene, camera)
      if (failed) throw Error('Shader')
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      renderer.dispose()
    },
  }
}
