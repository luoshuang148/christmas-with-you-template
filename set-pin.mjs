import { realpath, writeFile } from 'node:fs/promises'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeVerifier } from './access.mjs'

const root = await realpath(fileURLToPath(new URL('.', import.meta.url)))
if (!process.env.CHRISTMAS_CONTENT) throw Error('请指定项目外的相册目录')
const folder = await realpath(process.env.CHRISTMAS_CONTENT)
if (folder === root || folder.startsWith(root + sep)) throw Error('请指定项目外的相册目录')
if (process.stdin.isTTY) throw Error('请通过标准输入管道设置口令')
let code = ''
for await (const part of process.stdin) code += part
await writeFile(join(folder, '.access'), await makeVerifier(code.trim()), { mode: 0o600, flag: 'wx' })
