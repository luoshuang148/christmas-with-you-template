import { clamp, random, smooth, tau, type Frame } from './shape'

const colors = ['#ffbf5c', '#ff517e', '#61ffcb', '#ffe3a6', '#bb96ff']
const rnd = random(24618)
const stars = Array.from({ length: 246 }, (_, i) => {
  const a = i * 2.399963 + rnd() * 0.025
  const z = rnd() * 2 - 1
  const speed = Math.sqrt(1 - z * z) * (0.78 + rnd() * 0.25)
  const b = (tau * ((i * 53) % 192)) / 192
  return {
    x: Math.cos(a) * speed,
    y: Math.sin(a) * speed,
    z,
    hx: Math.sin(b) ** 3,
    hy: -(13 * Math.cos(b) - 5 * Math.cos(2 * b) - 2 * Math.cos(3 * b) - Math.cos(4 * b)) / 16 - 0.12,
    life: 0.76 + 0.33 * rnd(),
    drift: rnd() - 0.5,
    brightness: 0.48 + 0.52 * rnd(),
    phase: tau * rnd(),
  }
})

// 时间、横向落点、高度、半径、色号。主花之间穿插不同尺度的小花。
const heartTime = 6.18
export const show = [
  [0.92, 0.5, 0.27, 1, 0],
  [1.69, 0.16, 0.29, 0.58, 2],
  [2.02, 0.83, 0.18, 0.65, 1],
  [2.8, 0.46, 0.21, 0.73, 4],
  [3.56, 0.05, 0.33, 0.74, 3],
  [3.68, 0.95, 0.34, 0.8, 0],
  [4.27, 0.3, 0.16, 0.57, 1],
  [4.58, 0.71, 0.22, 0.62, 2],
  [5.35, 0.18, 0.27, 0.95, 0],
  [5.5, 0.83, 0.26, 0.98, 3],
  [heartTime, 0.5, 0.242, 0.9, 1],
  [6.92, 0.03, 0.42, 0.52, 2],
  [7.06, 0.97, 0.42, 0.52, 1],
] as const
export const stillTime = heartTime + 1.14

// 复用光点，避免为每颗火星逐帧创建渐变。
function makeGlow(color: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#fffde5')
  g.addColorStop(0.09, color)
  g.addColorStop(0.26, color + '65')
  g.addColorStop(0.55, color + '1e')
  g.addColorStop(1, color + '00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return c
}

export function makeFireworks() {
  const glow = colors.map(makeGlow)
  return function paint(ctx: CanvasRenderingContext2D, f: Frame, time: number, low: boolean) {
    const { width: w, height: h } = f
    const wide = w > h
    const short = wide && h <= 580
    const horizon = h * 0.83
    const span = Math.min(w * 0.48, h * 0.237)
    const scale = Math.min(1.55, Math.max(0.76, span / 175))
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = 'round'
    function light(x: number, y: number, r: number, color: number, opacity: number) {
      ctx.globalAlpha = clamp(opacity)
      ctx.drawImage(glow[color], x - r, y - r, r * 2, r * 2)
    }
    function stroke(x: number, y: number, u: number, v: number, width: number, color: string, alpha: number) {
      ctx.globalAlpha = clamp(alpha)
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(u, v)
      ctx.stroke()
    }
    // 岸线和水面。闪动的位置由同一批固定样本决定。
    const water = ctx.createLinearGradient(0, horizon - 24, 0, h)
    water.addColorStop(0, '#12465100')
    water.addColorStop(0.18, '#12465166')
    water.addColorStop(1, '#05171e00')
    ctx.globalAlpha = 1
    ctx.fillStyle = water
    ctx.fillRect(0, horizon - 24, w, h)
    for (const s of stars) {
      const x = w * (s.drift + 0.5),
        y = horizon + (0.5 + 0.5 * s.z) ** 2 * h * 0.165
      stroke(
        x,
        y,
        x + 2 + 14 * s.brightness,
        y,
        0.75,
        '#aadccf',
        0.08 + 0.05 * Math.sin(s.phase + time * 1.7),
      )
    }
    for (const [at, px, py, size, palette] of show) {
      const age = time - at
      const heart = at === heartTime
      const willow = palette === 0 || palette === 3
      const life = willow ? 3.1 : 2.12
      if (age < -0.81 || (!heart && age > life * 1.1)) continue
      const cx = px * w
      const cy = h * (short ? (heart ? 0.139 : 0.37 + py * 0.35) : heart && h < 700 ? 0.27 : py)
      const radius =
        span * size * (wide && !heart ? 1.23 : 1) * (short && heart ? 0.46 : heart && h < 700 ? 0.88 : 1)
      const strength = age < 0 ? smooth((age + 0.81) / 0.81) : heart ? 0.7 : clamp(1 - age / life)
      const color = colors[palette]
      if (age > 0) {
        // 光晕沿岸线扩散，水面反光保留其色相。
        ctx.save()
        ctx.translate(cx, horizon)
        ctx.scale(1, 0.11)
        light(0, 0, radius * 1.45, palette, 0.46 * strength)
        ctx.restore()
      }
      // 彩光在水面上拉成长短不同的细纹。
      for (let i = 0; i < 65; i++) {
        const s = stars[i]
        const v = s.z * 0.5 + 0.5
        const x = cx + radius * (s.drift * 0.85 + Math.sin(s.phase + time * 2) * 0.085)
        const y = horizon + v * v * h * 0.14
        stroke(
          x,
          y,
          x + radius * (0.015 + 0.13 * v * s.brightness),
          y,
          scale,
          color,
          strength * 0.68 * (1 - v),
        )
      }
      if (age < 0) {
        const t = (age + 0.81) / 0.81
        const start = cx + (w * 0.5 - cx) * 0.27
        for (let i = 0; i < 46; i++) {
          const u = t - i * 0.007
          if (u < 0) break
          const x = start + (cx - start) * u + stars[i].drift * i * 0.22
          const y = horizon + (cy - horizon) * (1 - (1 - u) ** 1.55)
          light(x, y, (i ? 5 : 21) * scale, 0, (1 - i / 46) ** 1.6)
        }
        continue
      }
      const flash = Math.exp(-age * 9)
      light(cx, cy, radius * 1.6, palette, 0.31 * strength + flash * 0.36)
      if (flash > 0.002) light(cx, cy, span * 0.56, 3, flash)
      const count = heart ? 226 : Math.round(95 + size * 135)
      const segments = low ? 3 : 6
      for (let i = 0; i < count; i += low ? 2 : 1) {
        const s = stars[i]
        const inner = heart ? i >= 192 : i % 5 === 0
        const lasting = heart && !inner
        const u = age / (life * s.life)
        if (!lasting && u >= 1) continue
        const twinkle = 0.5 + 0.5 * Math.sin(s.phase + time * (8 + 4 * s.z))
        const opacity =
          (0.13 + 0.87 * smooth(age / 0.18)) *
          s.brightness *
          (lasting ? 0.56 + 0.44 * twinkle : (1 - smooth((u - 0.45) / 0.55)) * (0.64 + 0.36 * twinkle))
        const col = inner ? 3 : palette
        const dx = lasting ? s.hx * 0.86 : s.x * (inner ? 0.44 : 1)
        const dy = lasting ? s.hy * 0.86 : s.y * (inner ? 0.44 : 1)
        const factor = lasting ? 1 + s.drift * 0.034 : 0.98
        const drag = lasting ? 4.9 : willow ? 2.24 : 3.25
        const fall = lasting ? 0 : willow ? 0.123 : 0.087
        const tail = lasting ? 0.15 : willow ? 0.65 : 0.32
        let lastX = 0,
          lastY = 0
        for (let j = 0; j <= segments; j++) {
          const t = Math.max(0, age - (j * tail) / segments)
          const d = radius * factor * (1 - Math.exp(-drag * t))
          const x = cx + dx * d + radius * fall * t * t * s.drift * 0.34
          const y = cy + dy * d + radius * fall * t * t
          if (j === 0) {
            const r = (inner ? 4.6 : 7 + twinkle * 2.6) * scale
            light(x, y, r, col, opacity)
            if (!low && i % 7 === 0) light(x, y, r * 2.8, col, opacity * 0.38)
            ctx.fillStyle = '#fffbe2'
            ctx.globalAlpha = opacity
            ctx.fillRect(x - 0.74 * scale, y - 0.74 * scale, 1.48 * scale, 1.48 * scale)
            if (lasting && age > 1.78) break
          } else {
            const fade = (1 - j / (segments + 1)) ** 1.19
            const alpha = opacity * fade * (lasting ? clamp(1 - age / 1.78) : 1)
            stroke(lastX, lastY, x, y, scale * (0.55 + fade * 0.67), colors[col], alpha * 0.85)
            if (!low && j < 4) stroke(lastX, lastY, x, y, scale * 3.3, colors[col], alpha * 0.135)
            if (willow && j % 2 === 1) light(x + s.drift * j, y + j, 3.4 * scale, 3, alpha * twinkle)
          }
          lastX = x
          lastY = y
          if (t === 0) break
        }
      }
    }
    ctx.restore()
  }
}
