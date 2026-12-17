import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readAlbum } from '../src/content/index.ts'
import { sample, constellation, heartPoint, spiral, drawPosition, drawDuration } from '../src/scene/shape.ts'
const album = JSON.parse(readFileSync('public/sample/album.json'))
const base = album.memories[0]
const read = (memories) => readAlbum({ schemaVersion: 1, memories })
test('合成清单、单张、空相册、上下限', () => {
  assert.equal(readAlbum(album).length, 8)
  assert.equal(read([base]).length, 1)
  assert.deepEqual(read([]), [])
  const dozen = Array.from({ length: 12 }, (_, i) => ({ ...base, id: String(i) }))
  assert.equal(read(dozen).length, 12)
  assert.throws(() => read([...dozen, base]))
  assert.throws(() => readAlbum({ schemaVersion: 2 }))
})
test('相册可整组省去日期和文字日期', () => {
  const undated = album.memories.map(({ date, dateLabel, ...memory }) => memory)
  assert.deepEqual(read(undated), undated)
  assert.deepEqual(read([{ ...undated[0], dateLabel: ' ' }]), [])
})
test('隔离重复 id、无效日期、路径、焦点和尺寸', () => {
  assert.equal(read([base, base]).length, 1)
  for (const patch of [
    { date: '2026-02-29' },
    { width: 0 },
    { thumbKey: '../a.jpg' },
    { displayKey: 'https://example.org/a.png' },
    { alt: '' },
    { caption: ' ' },
    { dateLabel: '' },
    { tile: 8 },
    { focalX: -1 },
    { focalY: 2 },
    { id: '' },
  ])
    assert.deepEqual(read([{ ...base, ...patch }, base]), [base])
  assert.equal(read([{ ...base, date: '2024-02-29' }]).length, 1)
})
test('不同画质的树形共享同一组采样前缀', () => {
  const low = sample(7000),
    high = sample(32000)
  assert.deepEqual(high.slice(0, low.length), low)
  assert.ok(high.every(Number.isFinite))
})

test('双星从树底出发，在凹口交汇后抵达树尖', () => {
  for (const step of [0, 0.78, 1]) {
    const a = heartPoint(step, -1),
      b = heartPoint(step, 1)
    assert.ok(Math.abs(a.x - b.x) < 1e-8)
    assert.equal(a.y, b.y)
  }
  assert.ok(heartPoint(0, 1).y > 0.98)
  assert.ok(Math.abs(heartPoint(1, 1).y + 0.027) < 1e-8)
  for (let i = 0; i <= 100; i++) {
    const a = heartPoint(i / 100, -1),
      b = heartPoint(i / 100, 1)
    assert.equal(a.x, -b.x)
    assert.ok(Math.abs(a.x) < 0.45)
  }
})
test('回忆落点由本机清单决定，重复日期也能独立点亮', () => {
  const dates = Array(12).fill('冬天')
  const stars = constellation(dates)
  assert.deepEqual(stars, constellation(dates))
  assert.notDeepEqual(stars, constellation([...dates.slice(0, 11), '春天']))
  for (const [i, a] of stars.entries()) {
    for (const b of stars.slice(i + 1)) assert.ok(Math.hypot((a.x - b.x) * 310, (a.y - b.y) * 316) > 44)
  }
})

test('飞星从地面出发，轨迹连续收至树顶，跳过后整棵树可见', () => {
  assert.equal(spiral(drawPosition(0)).x, 0)
  assert.ok(Math.abs(spiral(0).y - heartPoint(1, 1).y) < 1e-10)
  assert.equal(spiral(0).x, 0)
  let previous = drawPosition(0)
  for (let i = 1; i <= 240; i++) {
    const progress = drawPosition((drawDuration * i) / 240)
    assert.ok(progress < previous)
    const point = spiral(Math.max(progress, 0))
    assert.ok(Math.hypot(point.x, point.z) < 0.46)
    previous = progress
  }
  assert.ok(previous < -0.15)
  assert.equal(previous, drawPosition(100))
})
