import { clamp, heartPoint, random, smooth, type Frame } from './shape'

const rnd = random(2412)
const dust = Array.from({ length: 230 }, () => {
  const at = rnd() * 0.8
  return {
    at,
    p: heartPoint(at, 1),
    x: (rnd() - 0.5) * 0.064,
    y: (rnd() - 0.5) * 0.064,
    r: 0.4 + rnd() * 1.3,
  }
})
const trail = Array.from({ length: 121 }, (_, i) => heartPoint(i / 120, 1))

// 与树共用投影和时钟，画笔在两侧相遇后自然熄灭。
export function drawHeart(ctx: CanvasRenderingContext2D, f: Frame, progress: number, still: boolean) {
  if (progress < 0 || progress >= 1.24) return
  const { h, cx, top, stretch } = f
  const opacity = still ? 0.86 : 1 - smooth((progress - 0.89) / 0.35)
  const end = still ? 0.8 : clamp(progress)
  ctx.save()
  ctx.translate(cx, top)
  ctx.scale(stretch, 1)
  ctx.lineCap = 'round'
  ctx.globalCompositeOperation = 'lighter'
  for (const side of [-1, 1]) {
    const color = side === -1 ? '#ffa0a3' : '#ffd585'
    const point = heartPoint(end, side)
    ctx.strokeStyle = color
    ctx.beginPath()
    for (let i = 0; i < end * 120; i++) {
      const p = trail[i]
      ctx.lineTo(h * p.x * side, h * p.y)
    }
    ctx.lineTo(h * point.x, h * point.y)
    for (const [width, alpha] of [
      [13, 0.055],
      [5, 0.16],
      [1.35, 0.92],
    ]) {
      ctx.lineWidth = width
      ctx.globalAlpha = alpha * opacity
      ctx.stroke()
    }
    ctx.fillStyle = color
    for (const s of dust) {
      const age = end - s.at
      if (age < 0) continue
      const p = s.p
      const spread = 0.23 + Math.sqrt(age)
      ctx.globalAlpha = opacity * (1 - age * 0.68)
      ctx.beginPath()
      ctx.arc((p.x * side + s.x * spread) * h, (p.y + s.y * spread) * h, s.r, 0, 2 * Math.PI)
      ctx.fill()
    }
    if (still) continue
    const x = h * point.x,
      y = h * point.y,
      r = Math.min(46, h * 0.087)
    const halo = ctx.createRadialGradient(x, y, 0, x, y, r)
    halo.addColorStop(0, '#fffff2')
    halo.addColorStop(0.12, color)
    halo.addColorStop(0.42, color + '55')
    halo.addColorStop(1, color + '00')
    ctx.globalAlpha = opacity
    ctx.fillStyle = halo
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
    ctx.fillStyle = '#fffae0'
    for (let arm = 0; arm < 4; arm++) {
      ctx.beginPath()
      ctx.moveTo(x + (arm % 2 ? 0 : 2), y + (arm % 2 ? 2 : 0))
      ctx.lineTo(x + (arm % 2 ? 0 : -2), y + (arm % 2 ? -2 : 0))
      ctx.lineTo(x + Math.cos((arm * Math.PI) / 2) * r * 0.62, y + Math.sin((arm * Math.PI) / 2) * r * 0.62)
      ctx.fill()
    }
  }
  ctx.restore()
}
