import { makeFireworks, stillTime } from './fireworks'
import { random, tau, sample, type Frame } from './shape'

export function surface(canvas: HTMLCanvasElement, f: Frame) {
  const w = Math.round(f.width * f.ratio),
    h = Math.round(f.height * f.ratio)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(f.ratio, 0, 0, f.ratio, 0, 0)
  ctx.clearRect(0, 0, f.width, f.height)
  ctx.globalCompositeOperation = 'lighter'
  return ctx
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

export function staticTree(canvas: HTMLCanvasElement, f: Frame) {
  const { cx, top, h, angle } = f
  const ctx = surface(canvas, f)
  const pts = sample(23500)
  for (let i = 0; i < pts.length; i += 8) {
    const z = pts[i + 2] * Math.cos(angle) - pts[i] * Math.sin(angle)
    const kind = pts[i + 3]
    const drape = kind === 1 ? (z - pts[i + 2]) * 0.13 : 0
    const lens = h / (1 - z * 0.172)
    const x = cx + lens * f.stretch * (pts[i] * Math.cos(angle) + pts[i + 2] * Math.sin(angle)),
      y = top + 0.5 * h + lens * (pts[i + 1] + drape - 0.5)
    const r = pts[i + 5] * Math.min(1, h / 470) * 0.68
    ctx.globalAlpha = Math.min(1, pts[i + 4] * (z < 0 && kind !== 2 ? 0.16 : 1.55))
    if (kind && r > 1.8) glow(ctx, x, y, r * 4, '#e99135a6')
    ctx.fillStyle = kind ? '#ffda8a' : pts[i + 6] > 0.78 ? '#99f8c3' : '#14bd65'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

export function makeSky() {
  const rnd = random(1224)
  const shimmer = Array.from({ length: 480 }, () => ({
    phase: rnd() * tau,
    t: rnd(),
    speed: 0.6 + rnd() * 1.1,
    size: rnd(),
  }))
  const stars = Array.from({ length: 1550 }, () => ({ x: rnd(), y: rnd(), size: rnd(), phase: rnd() * tau }))
  const fireworks = makeFireworks()
  return function sky(canvas: HTMLCanvasElement, f: Frame, burst: number, still: boolean, low: boolean) {
    const { width: w, height: h, time } = f
    const ctx = surface(canvas, f)
    const total = Math.min(stars.length, Math.floor((w * h) / 880) + 210)
    for (let i = 0; i < (burst >= 0 ? total * 0.52 : total); i++) {
      const p = stars[i]
      const snow = i % 4 === 0 && !still
      const x = p.x * w + (snow ? Math.sin(p.phase + time * 0.47) * 13 : 0)
      const y = snow ? (p.y * h + time * (8 + p.size * 22)) % h : p.y * h
      const r = 0.34 + p.size ** 5 * (snow ? 2.25 : 1.07)
      ctx.globalAlpha = (0.2 + 0.63 * p.size) * (0.68 + 0.32 * Math.sin(time + p.phase))
      ctx.fillStyle = i % 3 === 0 ? '#fffcea' : '#ffd591'
      ctx.beginPath()
      ctx.arc(x, y, r, 0, tau)
      ctx.fill()
      if (p.size > 0.93 && !low) glow(ctx, x, y, 7 * r, '#fdb95c50')
      if (i % 57 === 0) {
        ctx.fillStyle = '#fff7c5'
        ctx.fillRect(x - 3, y - 0.45, 6, 0.9)
        ctx.fillRect(x - 0.45, y - 4, 0.9, 8)
      }
    }
    // 树下的光在水平方向碎开，随波纹闪动。
    if (f.fade && f.gather && f.tip < 1.17) {
      const { cx, top, stretch, gather } = f
      const lit = Math.min(1, (1.17 - f.tip) * 4) * gather
      const foot = top + f.h * 1.041
      const width = f.h * stretch
      for (const s of shimmer) {
        const a = s.phase + time * 0.085
        const pulse = 0.5 + 0.5 * Math.sin(5 * s.phase + time * s.speed)
        const r = s.t > 0.52 ? 0.464 + 0.022 * s.size : 0.34 + 0.025 * s.size
        const x = cx + width * r * Math.sin(a)
        const y = foot + f.h * (0.169 * r * Math.cos(a) + 0.015 * s.t)
        ctx.globalAlpha = lit * pulse * (0.09 + s.size * 0.7)
        ctx.fillStyle = s.t > 0.52 ? '#ffdb86' : '#80ffba'
        ctx.fillRect(x, y, 0.8 + s.size * 3.8, 0.8)
      }
    }
    ctx.globalAlpha = 1
    if (burst >= 0) fireworks(ctx, f, still ? stillTime : burst, low)
  }
}
