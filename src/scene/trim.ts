import { random, smooth, spiral, tau, type Frame } from './shape'

const rnd = random(38169)
// 交错分布在树枝前后，避免装饰随转动排成一列。
const baubles = Array.from({ length: 46 }, (_, i) => {
  const y = 0.14 + 0.8 * Math.sqrt((i + 0.3) / 46)
  return {
    y,
    radius: y * (0.29 + rnd() * 0.097),
    angle: i * 2.4,
    size: 0.009 + rnd() * 0.009,
    red: i % 3 !== 0,
  }
})

const embers = Array.from({ length: 140 }, () => ({
  age: rnd(),
  drift: rnd() - 0.5,
  flicker: rnd() * tau,
  size: 0.4 + 1.15 * rnd(),
}))

export function drawTrim(ctx: CanvasRenderingContext2D, f: Frame) {
  const { h, cx, top, stretch, tip, angle } = f
  ctx.save()
  ctx.translate(cx, top)
  ctx.lineCap = 'round'
  const scale = h / 480
  // 飞星的尾迹随深度变暗，划过后只留下细金丝。
  const head = Math.max(0, tip)
  for (let i = 0; i < 2; i++) {
    const end = i ? Math.min(1.17, head + 0.072) : 1
    if (i && tip < -0.08) continue
    ctx.beginPath()
    let drawing = false
    for (let t = head; t <= end; t += 0.0014) {
      const p = spiral(t, angle)
      const lens = h / (1 - p.z * 0.172)
      const x = p.x * stretch * lens
      const y = (p.y - 0.5) * lens + h * 0.5
      if (!i && p.z < -0.012) drawing = false
      else if (drawing) ctx.lineTo(x, y)
      else {
        ctx.moveTo(x, y)
        drawing = true
      }
    }
    ctx.globalAlpha = i ? smooth((tip + 0.08) / 0.12) : 0.86
    ctx.lineWidth = (i ? 10 : 5) * scale
    ctx.strokeStyle = '#ffad3933'
    ctx.stroke()
    ctx.lineWidth = (i ? 2.8 : 1.05) * scale
    ctx.strokeStyle = '#fff5c5'
    ctx.stroke()
  }
  if (tip > -0.05) {
    for (const ember of embers) {
      const age = (ember.age + f.time * 1.6) % 1
      const p = spiral(head + age * 0.115, angle)
      const lens = h / (1 - p.z * 0.172)
      const x = p.x * stretch * lens + ember.drift * age * h * 0.12
      const y = h * 0.5 + (p.y - 0.5) * lens + age * h * (0.04 * Math.cos(ember.flicker) + age * 0.032)
      ctx.globalAlpha = smooth((tip + 0.05) / 0.12) * (1 - age)
      ctx.fillStyle = ember.size < 1 ? '#ffb844' : '#fff7c9'
      ctx.beginPath()
      ctx.arc(x, y, ember.size * scale, 0, tau)
      ctx.fill()
    }
  }
  ctx.globalCompositeOperation = 'source-over'
  for (const ball of baubles) {
    const { y, red } = ball
    const a = angle + ball.angle
    const visible = smooth((Math.cos(a) - 0.08) * 3) * smooth((y - tip - 0.04) * 8)
    if (!visible) continue
    const z = ball.radius * Math.cos(a)
    const lens = h / (1 - z * 0.172)
    const x = ball.radius * Math.sin(a) * stretch * lens
    const py = h * 0.5 + (y - 0.5 + 0.105 * z) * lens
    const r = lens * ball.size
    ctx.globalAlpha = visible
    ctx.fillStyle = '#ffdb8a'
    ctx.fillRect(x - r * 0.23, py - r * 1.28, r * 0.46, r * 0.46)
    const glass = ctx.createRadialGradient(x - r * 0.36, py - r * 0.45, 0, x, py, r)
    glass.addColorStop(0, '#fffce0')
    glass.addColorStop(0.2, red ? '#ff9c75' : '#fff8b6')
    glass.addColorStop(0.55, red ? '#ed2433' : '#fcb039')
    glass.addColorStop(0.91, red ? '#810b24' : '#a45212')
    glass.addColorStop(1, red ? '#ffa480' : '#ffe598')
    ctx.fillStyle = glass
    ctx.beginPath()
    ctx.arc(x, py, r, 0, tau)
    ctx.fill()
  }
  ctx.restore()
}
