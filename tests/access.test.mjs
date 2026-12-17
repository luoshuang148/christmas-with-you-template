import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm, symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { createAccess, makeVerifier } from '../access.mjs'

const verifier = await makeVerifier('6843')

test('错误口令限速，冷却结束后可恢复，本机会话到期失效', async () => {
  let now = 1000
  const access = createAccess(verifier, () => now)
  const req = { headers: {} }
  const headers = new Map()
  const res = { setHeader: (name, value) => headers.set(name, value) }
  assert.equal(await access.login(req, res, '123'), 400)
  for (let i = 0; i < 4; i++) assert.equal(await access.login(req, res, '0000'), 401)
  assert.equal(await access.login(req, res, '0000'), 429)
  assert.equal(await access.login(req, res, '6843'), 429)
  assert.equal(headers.get('Retry-After'), '900')
  assert(!headers.has('Set-Cookie'))
  now += 900000
  assert.equal(await access.login(req, res, '6843'), 204)
  const cookie = headers.get('Set-Cookie')
  assert.match(cookie, /^cwy=[a-f0-9]{64};/)
  for (const flag of ['HttpOnly', 'SameSite=Strict', 'Path=/sample/', 'Max-Age=1800'])
    assert(cookie.includes(flag))
  req.headers.cookie = cookie.split(';')[0]
  assert(access.valid(req))
  now += 1800000
  assert(!access.valid(req))
})

test('清单与两级照片要求有效会话，锁定立即撤销', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'album-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const memories = [{ thumbKey: 'thumb.webp', displayKey: 'full.webp' }]
  await writeFile(join(dir, '.access'), verifier)
  await writeFile(join(dir, 'album.json'), JSON.stringify({ memories }))
  for (const file of ['tree.webp', 'thumb.webp', 'full.webp', 'unused.webp'])
    await writeFile(join(dir, file), file)
  process.env.CHRISTMAS_CONTENT = dir
  process.env.PORT = '0'
  const { server } = await import('../preview.mjs')
  t.after(() => server.close())
  if (!server.listening) await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const get = (file, headers = {}, method = 'GET') => fetch(origin + '/sample/' + file, { method, headers })
  const post = (file, body, headers = {}) =>
    fetch(origin + '/sample/' + file, {
      method: 'POST',
      body,
      headers: { origin, 'X-Album': '1', ...headers },
    })
  assert.deepEqual(await (await get('entry.json')).json(), { locked: true })
  assert.equal((await get('tree.webp')).status, 401)
  const paths = ['album.json', 'thumb.webp', 'full.webp']
  for (const file of paths) {
    for (const method of ['GET', 'HEAD']) {
      const r = await get(file, { Range: 'bytes=0-9' }, method)
      assert.equal(r.status, 401)
      assert.equal(await r.text(), '')
      assert.match(r.headers.get('cache-control'), /no-store/)
    }
  }
  assert.equal((await post('unlock', '6843', { origin: 'https://example.org' })).status, 403)
  assert.equal((await post('unlock', '1111')).status, 401)
  const login = await post('unlock', '6843')
  assert.equal(login.status, 204)
  const cookie = login.headers.get('set-cookie').split(';')[0]
  assert.equal((await get('session', { cookie })).status, 204)
  for (const file of paths) {
    const r = await get(file, { cookie })
    assert.equal(r.status, 200)
    assert.match(r.headers.get('cache-control'), /no-store/)
    assert.equal(await r.text(), file === 'album.json' ? JSON.stringify({ memories }) : file)
    assert.equal((await get(file)).status, 401)
  }
  for (const file of ['tree.webp', 'unused.webp', 'letter.json', '.access'])
    assert.equal((await get(file, { cookie })).status, 404)
  await rm(join(dir, 'full.webp'))
  await symlink(join(dir, '.access'), join(dir, 'full.webp'))
  assert.equal((await get('full.webp', { cookie })).status, 404)
  assert.equal((await post('logout', '', { cookie })).status, 204)
  for (const file of paths) assert.equal((await get(file, { cookie })).status, 401)
})
