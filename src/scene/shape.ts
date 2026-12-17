export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const tau = Math.PI * 2
export const clamp = (x: number) => Math.min(1, Math.max(0, x))
export function smooth(x: number) {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

// t 从树尖到树底，最后一段在地面收拢。星尖和光轨共享同一个投影。
export function spiral(t: number, rotation = 0) {
  const angle = tau * (5.15 * t + 0.17) + rotation
  const radius = (0.449 * t + 0.009 * smooth(t * 20)) * (1 - smooth((t - 1) / 0.17))
  const z = radius * Math.cos(angle)
  return {
    x: radius * Math.sin(angle),
    y: -0.027 + Math.min(1, t) * 1.04 + z * 0.13,
    z,
  }
}

export const drawDuration = 4.1
export function drawPosition(seconds: number) {
  const t = clamp(seconds / drawDuration)
  return 1.17 - 1.34 * t * (0.62 + 0.38 * t)
}

// 局部坐标以树高为单位，y 自树尖向下，z 朝向观众。
export function sample(count: number) {
  const rnd = random(241226)
  const points = new Float32Array(count * 8)
  for (let i = 0; i < count; i++) {
    const kind = i % 100
    let x, y, z, light, size, type
    const seed = rnd()
    if (kind < 15) {
      const t = rnd()
      const p = spiral(t)
      const fuzz = seed < 0.45 ? 0.0015 : 0.023
      x = p.x + (rnd() - 0.5) * fuzz
      z = p.z
      y = p.y + (rnd() - 0.5) * fuzz
      type = 1
      size = seed > 0.986 ? 5 : 0.55 + 1.45 * rnd()
      light = 0.32 + rnd() * 0.52
    } else if (kind < 22) {
      const t = rnd(),
        a = rnd() * tau,
        r = 0.09 + 0.49 * (kind < 17 ? 0.72 + 0.016 * rnd() : t)
      x = r * Math.sin(a)
      z = r * Math.cos(a)
      y = 1.04 + z * 0.136 + (rnd() - 0.5) * (0.016 + 0.027 * t)
      light = (0.14 + 0.73 * rnd()) * (1 - t * 0.8)
      type = 2
      size = 0.6 + 1.6 * rnd()
    } else {
      const layer = Math.floor(Math.sqrt(rnd()) * 11)
      const n = 9 + layer * 2
      const branch = Math.floor(rnd() * n)
      const phase = layer * 2.4 + (branch * tau) / n
      const t = rnd() ** 0.71
      const a = phase + (rnd() - 0.5) * (0.39 - 0.28 * t) + Math.sin(phase * 5) * t * 0.089
      const end = (layer + 1) / 11
      const r = (0.015 + 0.404 * end) * (0.13 + 0.87 * t) * (0.96 + 0.08 * Math.sin(phase * 7 + layer))
      x = r * Math.sin(a)
      z = r * Math.cos(a)
      const curl = 0.22 * (1 - t) ** 2 + 0.07 * (1 - t) + 0.016 * Math.sin(phase * 4)
      y =
        end * (1 - curl - 0.052 * t ** 7) +
        z * 0.105 +
        (rnd() - 0.5) * (0.009 + 0.046 * end) * (1.2 - 0.72 * t)
      y -= 0.045 * (1 - t)
      type = seed > 0.989 ? 3 : 0
      size = type === 3 ? 2 + rnd() * 4 : 0.72 + 2.36 * rnd() ** 2
      light = (0.18 + 0.82 * rnd() ** 2) * (0.45 + 0.7 * t)
      if (type === 3) light = 0.55 + 0.45 * rnd()
    }
    points.set([x, y, z, type, light, size, rnd(), rnd()], i * 8)
  }
  return points
}

export interface Frame {
  width: number
  height: number
  cx: number
  top: number
  h: number
  ratio: number
  stretch: number
  angle: number
  gather: number
  tip: number
  time: number
  fade: number
}

// 两道星光从同一点出发，在心形凹口相遇，再一起飞向树尖。
export function heartPoint(progress: number, side: number) {
  const t = clamp(progress / 0.78)
  const a = Math.PI * (1 - t)
  const up = smooth((progress - 0.82) / 0.18)
  const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)
  return { x: side * 0.442 * Math.sin(a) ** 3, y: mix(0.55 - y * 0.026, -0.027, up) }
}

// 预留右下的相纸位置。日期只在本机决定落点，重复日期也不会占用同一颗星。
export function constellation(dates: string[]) {
  const slots = [
    [0.01, 0.17],
    [-0.077, 0.325],
    [0.08, 0.369],
    [-0.16, 0.47],
    [0.003, 0.506],
    [0.18, 0.524],
    [-0.19, 0.62],
    [-0.033, 0.668],
    [0.14, 0.672],
    [-0.22, 0.79],
    [-0.061, 0.813],
    [0.015, 0.948],
  ]
  return dates.map((date, index) => {
    let hash = 17 + index
    for (const ch of date) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) >>> 0
    const [x, y] = slots.splice(hash % slots.length, 1)[0]
    return { x: x + ((hash >> 8) & 15) * 0.0007 - 0.005, y: y + ((hash >> 12) & 15) * 0.0009 - 0.007 }
  })
}
