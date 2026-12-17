import { createServer } from 'node:http'
import { readFile, realpath, lstat } from 'node:fs/promises'
import { dirname, extname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { createAccess } from './access.mjs'

const project = await realpath(dirname(fileURLToPath(import.meta.url)))
const dist = join(project, 'dist')
const port = Number(process.env.PORT || 4173)
const external = process.env.CHRISTMAS_CONTENT
const content = await realpath(external || join(dist, 'sample'))
if (external && (content === project || content.startsWith(project + sep)))
  throw Error('请把私人素材放到项目目录之外')
const origin = new URL('http://127.0.0.1:' + port)
async function safeRead(file) {
  if ((await realpath(file)) !== file) throw Error('资源不可用')
  return readFile(file)
}
let access = null
if (external) {
  const file = join(content, '.access')
  const stat = await lstat(file).catch((error) => {
    if (error.code !== 'ENOENT') throw error
  })
  if (stat) access = createAccess(await safeRead(file))
}
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
}
export const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=()')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
  )
  function finish(code) {
    res.writeHead(code)
    res.end()
  }
  const url = req.url
  const site = req.headers['sec-fetch-site']
  if (req.headers.host !== origin.host || (site && !['none', 'same-origin'].includes(site) && url !== '/'))
    return finish(403)
  try {
    if (req.method === 'POST') {
      if (!access || req.headers.origin !== origin.origin || req.headers['x-album'] !== '1')
        return finish(403)
      if (url === '/sample/logout') {
        access.logout(req, res)
        return finish(204)
      }
      if (url !== '/sample/unlock') return finish(404)
      if (req.headers['content-length'] !== '4') return finish(400)
      let pin = ''
      for await (const chunk of req) pin += chunk
      return finish(await access.login(req, res, pin))
    }
    if (!['GET', 'HEAD'].includes(req.method)) return finish(405)
    if (url === '/sample/entry.json') {
      res.setHeader('Content-Type', 'application/json')
      return res.end(JSON.stringify({ locked: !!access }))
    }
    const item = /^\/sample\/(album\.json|[\w-]+\.(?:jpg|jpeg|webp|png))$/.exec(url)
    if (access && url.startsWith('/sample/')) {
      if (!access.valid(req)) return finish(401)
      if (url === '/sample/session') return finish(204)
    }
    if (
      !item &&
      !/^\/(?:index\.html|star\.svg|(?:Wen|Vibes)-OFL\.txt|assets\/(?:[\w-]+\.(?:js|css|woff2)|winter-[\w-]+\.mp3))?$/.test(url)
    )
      return finish(404)
    const file = item ? join(content, item[1]) : join(dist, url === '/' ? 'index.html' : url)
    if (item && item[1] !== 'album.json') {
      const { memories } = JSON.parse(await safeRead(join(content, 'album.json')))
      if (!memories.some((m) => m?.thumbKey === item[1] || m?.displayKey === item[1])) return finish(404)
    }
    let data = await safeRead(file)
    if (file.endsWith('.mp3')) {
      // 手机播放器会先探测开头几个字节，再按需读取后续部分。
      res.setHeader('Accept-Ranges', 'bytes')
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
      if (range && (range[1] || range[2])) {
        const size = data.length
        const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
        const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1
        if (start > end) {
          res.setHeader('Content-Range', 'bytes */' + size)
          return finish(416)
        }
        res.statusCode = 206
        res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
        data = data.subarray(start, end + 1)
      }
    } else if (!item && req.headers['accept-encoding']?.includes('gzip')) {
      data = gzipSync(data)
      res.setHeader('Content-Encoding', 'gzip')
    }
    res.writeHead(res.statusCode, { 'Content-Type': mime[extname(file)], 'Content-Length': data.length })
    res.end(data)
  } catch {
    finish(404)
  }
})
server.listen(port, '127.0.0.1', () => {
  if (port === 0) origin.port = String(server.address().port)
  console.log((access ? '相册已设密码' : '相册免密') + '  ' + origin.origin + '/')
})
