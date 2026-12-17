import { drawDuration, drawPosition, mix, smooth, spiral, tau, type Frame } from './shape'
import { makeSky, staticTree, surface } from './sky'

import { drawTrim } from './trim'
import { show as fireworks, stillTime } from './fireworks'
import { drawHeart } from './heart'

export type Chapter = 'cover' | 'drawing' | 'intro' | 'tree' | 'gallery' | 'detail' | 'wish'
interface State {
  chapter: Chapter
  index: number
  reduced: boolean
  simple: boolean
  hidden: boolean
  rotation: number
  drag: number
  replay: number
  heart: number
  touching: boolean
  explode: (size: number) => void
  reveal: () => void
  finish: () => void
  fallback: () => void
}

export function stage(root: HTMLElement, state: State) {
  const element = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const canvas = element<HTMLCanvasElement>('.webgl')
  const flat = element<HTMLCanvasElement>('.flat')
  const field = element<HTMLCanvasElement>('.sky')
  const crown = element('.crown')
  const sky = makeSky()
  let focusPrint = false
  let gpu: ReturnType<typeof import('./gpu').createGPU> | undefined
  let disposed = false,
    timeout = 0,
    restoreAttempts = 0
  let width = 0,
    height = 0,
    frameId = 0,
    last = 0,
    clock = 0,
    drawing = 0,
    intro = 0,
    gallery = 0,
    cursor = 0,
    lastDrag = 0
  let chapter = state.chapter,
    replay = 0,
    burst = -1,
    paintedBurst = -1,
    lastFlat = '',
    previousSky = -1
  let level = 1,
    elapsed = 0,
    samples: number[] = [],
    slow = 0
  let heart = state.heart,
    heartTime = -1,
    idle = 0,
    spin = 0
  let bar = 0,
    safe = 0
  const observer = new ResizeObserver(resize)
  function resize() {
    width = root.clientWidth
    height = root.clientHeight
    bar = element('header').getBoundingClientRect().bottom
    safe = parseFloat(getComputedStyle(root).paddingBottom)
    samples = []
    elapsed = 0
    last = 0
    previousSky = -1
    lastFlat = ''
    wake()
  }
  function wake() {
    if (!frameId && !disposed && !state.hidden) frameId = requestAnimationFrame(draw)
  }
  function fallback() {
    gpu?.dispose()
    gpu = undefined
    clearTimeout(timeout)
    if (!disposed) {
      state.fallback()
      wake()
    }
  }
  async function init() {
    timeout = window.setTimeout(fallback, 5000)
    try {
      const { createGPU } = await import('./gpu')
      if (!disposed && !state.simple) gpu = createGPU(canvas)
      clearTimeout(timeout)
      wake()
    } catch {
      fallback()
    }
  }
  function lost(event: Event) {
    event.preventDefault()
    gpu?.dispose()
    gpu = undefined
    if (++restoreAttempts > 1) fallback()
    else timeout = window.setTimeout(fallback, 2500)
    wake()
  }
  function restored() {
    clearTimeout(timeout)
    if (!state.simple) void init()
  }
  function measure(dt: number) {
    if (dt <= 0 || state.reduced || state.simple || !gpu) return
    elapsed += dt
    if (elapsed < 3) return
    samples.push(dt)
    if (elapsed >= 6) {
      samples.sort((a, b) => a - b)
      slow = samples[Math.floor(samples.length * 0.95)] > 0.04 ? slow + 1 : 0
      if (slow >= 2) {
        if (level === 1) {
          level = 0
          elapsed = -7
        } else fallback()
        slow = 0
      } else elapsed = 3
      samples = []
    }
  }
  function draw(now: number) {
    frameId = 0
    if (state.hidden || !width || !height) {
      last = 0
      return
    }
    const raw = last ? (now - last) / 1000 : 0
    const dt = Math.min(raw, 0.05)
    last = now
    const { reduced, simple, index } = state
    const still = reduced || simple
    if (chapter !== state.chapter) {
      const previous = chapter
      chapter = state.chapter
      focusPrint = chapter === 'gallery' && previous !== 'wish'
      if (chapter === 'gallery' && previous !== 'tree') {
        gallery = 1
        cursor = state.index
      }
      if (chapter === 'tree' && previous !== 'gallery') gallery = 0
      if (chapter === 'intro') intro = 0
      heartTime = -1
      if (chapter === 'cover' || chapter === 'drawing') {
        drawing = 0
        spin = 0
        idle = 0
      }
      if (chapter === 'tree' && gallery === 0) cursor = index
      if (chapter !== 'wish') burst = -1
      previousSky = -1
    }
    if (state.replay !== replay) {
      replay = state.replay
      paintedBurst = -1
      burst = chapter === 'wish' ? 0 : -1
      previousSky = -1
    }
    if (!still) {
      clock += dt
      measure(raw)
    }
    if (burst >= 0) burst = still ? stillTime : burst + dt
    const tracing = chapter === 'drawing'
    const cover = chapter === 'cover' || tracing
    const opening = chapter === 'intro'
    const tree = chapter === 'tree'
    const album = chapter === 'gallery'
    if (state.heart !== heart) {
      heart = state.heart
      heartTime = still && heartTime >= 0 ? -1 : 0
    }
    if (!still && heartTime >= 0) {
      heartTime += dt
      if (heartTime > 3.23) heartTime = -1
    }
    if (tracing) {
      if (gpu) drawing += dt
      if (drawing >= drawDuration || still) state.finish()
    }
    if (opening) {
      intro += dt
      if (intro >= 3.35 || still) state.finish()
    }
    const progress = opening ? smooth(intro / 1.3) : cover ? 0 : 1
    const target = album || chapter === 'detail' ? 1 : 0
    gallery = still
      ? target
      : gallery + Math.sign(target - gallery) * Math.min(Math.abs(target - gallery), dt / 1.2)
    const arc = smooth(gallery)
    // 向左滑增大游标，松手后从当前进度继续移动。
    if (album && !state.touching) cursor += lastDrag
    lastDrag = album ? state.drag : 0
    cursor = still ? index : mix(cursor, index, 1 - Math.exp(-dt * 13))
    if (Math.abs(cursor - index) < 0.001) cursor = index
    const portrait = width <= 730 && height >= width
    const short = height <= 545 && !portrait
    // 手机按可用高度分配标题、树和拇指操作区，避开刘海和底部指示条。
    const coverStart = bar + Math.min(134, height * 0.145) + 14
    const coverEnd = height - safe - height * 0.03 - 78
    const sizeCover = portrait
      ? Math.min((coverEnd - coverStart) / 1.25, width * 1.13)
      : Math.min(height * 0.706, width * 0.51)
    const treeStart = bar + 10
    const treeEnd = height - safe - 88
    const sizeTree = portrait
      ? Math.min((treeEnd - treeStart) / 1.26, width * 1.28)
      : Math.min(height * (short ? 0.64 : 0.695), width)
    const zoom = opening ? 1 + 0.047 * Math.sin(Math.PI * smooth(intro / 3.35)) : 1
    const h = mix(sizeCover, sizeTree, progress) * zoom * (1 - 0.085 * arc)
    const stretch = Math.min(1, (width * 0.97) / h)
    const cx = mix(width * (portrait ? 0.5 : 0.704), width * (short ? 0.34 : portrait ? 0.5 : 0.48), progress)
    const top = mix(
      portrait ? (coverStart + coverEnd) / 2 - h * 0.51 : height * 0.496 - h * 0.5,
      portrait ? (treeStart + treeEnd) / 2 - h * 0.51 : height * (short ? 0.515 : 0.47) - h * 0.5,
      progress,
    )
    // 封面缓慢自转。进入后在相纸可见的角度内轻摆，触碰时立即停住。
    if (!still && !state.touching && gallery === 0) {
      if (cover && gpu) spin += dt * 0.23
      if (tree) idle += dt
    }
    const angle =
      state.rotation +
      (cover
        ? spin
        : opening
          ? (spin - tau * Math.round(spin / tau)) * (1 - smooth(intro / 2.8))
          : -0.24 + 0.24 * Math.cos(idle * 0.62))
    const heartProgress = opening
      ? (intro - 0.14) / 2.58
      : tree && heartTime >= 0
        ? still
          ? 0.8
          : heartTime / 2.6
        : -1
    const gather = 1 - smooth(gallery * 1.7)
    const tip = drawPosition(tracing && !still ? drawing : drawDuration)
    const fade = cover || opening || tree || album ? 1 - arc * 0.66 : 0
    const ratio = Math.min(
      devicePixelRatio,
      level ? 1.5 : 1,
      Math.sqrt((level ? 1500000 : 900000) / (width * height)),
    )
    const f: Frame = {
      width,
      height,
      cx,
      top,
      h,
      angle,
      gather,
      tip,
      ratio,
      time: still ? 0 : clock,
      fade,
      stretch,
    }
    if (previousSky < 0 || (!still && clock - previousSky >= 0.031)) {
      sky(field, f, burst, still, !level)
      if (burst >= 0 && paintedBurst < stillTime) {
        if (!still) {
          for (const [at, , , size] of fireworks) {
            if (paintedBurst < at && at <= burst) state.explode(size)
          }
        }
        if (burst >= stillTime) state.reveal()
        paintedBurst = burst
      }
      previousSky = clock
    }
    const useGPU = gpu && !simple
    canvas.hidden = !useGPU || !fade
    const heartVisible = heartProgress >= 0 && heartProgress < 1.24
    flat.hidden = !fade || (!!useGPU && gather === 0) || (!useGPU && tracing && !still)
    if (fade) {
      if (useGPU) {
        try {
          gpu!.draw(f, level ? 40000 : 12500)
          if (!flat.hidden) {
            flat.style.opacity = String(gather)
            const ctx = surface(flat, f)
            drawTrim(ctx, f)
            if (heartVisible) drawHeart(ctx, f, heartProgress, still)
            lastFlat = ''
          }
        } catch {
          fallback()
        }
      } else if (!flat.hidden) {
        const key = [width, height, cover, opening, tree, state.rotation, heartVisible].join()
        if (key !== lastFlat) {
          staticTree(flat, f)
          drawTrim(flat.getContext('2d')!, f)
          if (heartVisible) drawHeart(flat.getContext('2d')!, f, 0.8, true)
          lastFlat = key
        }
        flat.style.opacity = String(1 - arc)
      }
    }
    root.style.setProperty('--x', cx + 'px')
    root.style.setProperty('--y', top + h * 0.64 + 'px')
    root.style.setProperty('--h', h + 'px')
    root.style.setProperty('--tree-width', h * stretch + 'px')
    root.style.setProperty('--arc', String(1 - arc))
    root.style.setProperty('--glow', String(fade * gather * smooth((1.17 - tip) * 2)))
    const lead = spiral(Math.max(tip, 0), angle)
    const lens = 1 / (1 - lead.z * 0.172)
    const starX = cx + lead.x * lens * h * stretch
    const starY = top + h * (0.5 + (lead.y - 0.5) * lens)
    const flash = 1 - smooth(Math.abs(tip + 0.056) / 0.11)
    const size = 0.53 + 0.43 * smooth(-tip / 0.06) + flash * 0.49
    crown.style.transform =
      'translate3d(' + starX + 'px,' + starY + 'px,0) translate(-50%,-50%) scale(' + size + ')'
    crown.style.opacity = String(gather)
    const cardWidth = Math.min(width * (portrait ? 0.69 : 0.62), height * 0.425, 320)
    const albumY = portrait ? (bar + height - safe - 122) / 2 + 20 : height * 0.48
    const theta = 1.18 + angle,
      z = 0.33 * Math.cos(theta),
      perspective = 1 / (1 - z * 0.172)
    const ax = cx + h * stretch * 0.308 * Math.sin(theta) * perspective,
      ay = top + h * (0.5 + 0.36 * perspective) + (still ? 0 : Math.sin(clock * 1.6) * 2.5)
    const start = opening ? smooth((intro - 2.57) / 0.72) : 1
    for (const card of root.querySelectorAll<HTMLElement>('.print')) {
      const offset = Number(card.dataset.index) - (cursor + state.drag)
      const side = Number(card.dataset.index) !== index
      const q = Math.abs(offset)
      const k = side ? 1 : arc
      const x = mix(ax, width / 2 + cardWidth * 0.988 * offset, k)
      const y = mix(ay, albumY + cardWidth * 0.071 * q * q, k)
      const scale = mix(
        Math.min(0.49, (h * 0.224) / cardWidth, (width * 0.258) / cardWidth),
        Math.max(0.66, 1 - 0.145 * q),
        k,
      )
      const opacity = side ? arc : mix(smooth((z + 0.06) / 0.14) * start, 1, smooth(gallery * 3))
      card.style.transform =
        'translate3d(' +
        x +
        'px,' +
        y +
        'px,0) translate(-50%,-50%) rotate(' +
        mix(still ? 9 : 9 + Math.sin(clock * 1.6) * 2, Math.min(7, Math.max(-7, offset * 5)), k) +
        'deg) scale(' +
        scale +
        ')'
      card.style.opacity = String(opacity)
      card.style.zIndex = String(5 - Math.round(q))
      card.style.filter = 'brightness(' + Math.max(0.45, 1 - 0.26 * q) + ')'
      card.style.setProperty('--hang', String((1 - arc) * start))
      card.style.visibility = opacity < 0.05 ? 'hidden' : 'visible'
    }
    if (focusPrint && album) {
      const print = element<HTMLButtonElement>('.print[data-focus]')
      if (print && print.style.visibility === 'visible') {
        print.focus({ preventScroll: true })
        focusPrint = false
      }
    }
    const reading = chapter === 'detail'
    if (reading && !still) root.style.setProperty('--pull', -state.drag * 46 + 'px')
    if ((!still && !reading) || chapter !== state.chapter) wake()
    else last = 0
  }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', restored)
  observer.observe(root)
  resize()
  if (!state.simple && window.WebGL2RenderingContext) void init()
  else fallback()
  return {
    update() {
      if (state.hidden) {
        cancelAnimationFrame(frameId)
        frameId = 0
        last = 0
        elapsed = 0
        samples = []
      }
      if (state.simple && gpu) fallback()
      previousSky = -1
      wake()
    },
    destroy() {
      disposed = true
      clearTimeout(timeout)
      cancelAnimationFrame(frameId)
      observer.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      gpu?.dispose()
    },
  }
}
