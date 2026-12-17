import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const lifetime = 30 * 60
const cooldown = 15 * 60
export async function makeVerifier(pin) {
  if (!/^[0-9]{4}$/.test(pin)) throw Error('需要四位数字')
  const salt = randomBytes(16)
  return Buffer.concat([salt, await derive(pin, salt, 32)])
}

// 单实例、单相册。所有来源共享失败次数，不信任转发的客户端地址。
export function createAccess(verifier, now = Date.now) {
  if (verifier.length !== 48) throw Error('相册校验文件无效')
  const sessions = new Map()
  const name = 'cwy'
  const flags = 'HttpOnly; SameSite=Strict; Path=/sample/'
  const token = (req) =>
    req.headers.cookie
      ?.split(/;\s*/)
      .find((c) => c.startsWith(name + '='))
      ?.slice(name.length + 1)
  let failures = 0,
    blockedUntil = 0,
    checking = false
  return {
    valid(req) {
      const id = token(req)
      if (sessions.get(id) > now()) return true
      sessions.delete(id)
      return false
    },
    logout(req, res) {
      sessions.delete(token(req))
      res.setHeader('Set-Cookie', name + '=; Max-Age=0; ' + flags)
    },
    async login(req, res, pin) {
      const wait = Math.ceil((blockedUntil - now()) / 1000)
      if (wait > 0 || checking) {
        res.setHeader('Retry-After', String(Math.max(1, wait)))
        return 429
      }
      if (!/^[0-9]{4}$/.test(pin)) return 400
      checking = true
      try {
        const key = await derive(pin, verifier.subarray(0, 16), 32)
        if (!timingSafeEqual(key, verifier.subarray(16))) {
          if (++failures < 5) return 401
          failures = 0
          blockedUntil = now() + cooldown * 1000
          res.setHeader('Retry-After', String(cooldown))
          return 429
        }
        failures = 0
        sessions.delete(token(req))
        for (const [id, end] of sessions) if (end <= now()) sessions.delete(id)
        if (sessions.size >= 16) sessions.delete(sessions.keys().next().value)
        const id = randomBytes(32).toString('hex')
        sessions.set(id, now() + lifetime * 1000)
        res.setHeader('Set-Cookie', name + '=' + id + '; Max-Age=' + lifetime + '; ' + flags)
        return 204
      } finally {
        checking = false
      }
    },
  }
}
