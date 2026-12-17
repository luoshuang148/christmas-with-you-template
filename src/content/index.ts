export interface Memory {
  id: string
  date?: string
  dateLabel?: string
  title?: string
  alt: string
  caption: string
  thumbKey: string
  displayKey: string
  width: number
  height: number
  focalX?: number
  focalY?: number
  tile?: number
}

const text = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const imageKey = (v: unknown) => text(v) && /^[a-zA-Z0-9_-]+\.(?:webp|jpe?g|png)$/.test(v)
const size = (v: number) => Number.isSafeInteger(v) && v > 0
const focus = (v?: number) => v === undefined || (Number.isFinite(v) && v >= 0 && v <= 1)
function dateOK(v?: string) {
  return (
    text(v) &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v
  )
}

export function readAlbum(data: { schemaVersion: number; memories: Memory[] }) {
  if (data?.schemaVersion !== 1 || !Array.isArray(data.memories) || data.memories.length > 12)
    throw Error('回忆清单格式或数量有误')
  const ids = new Set<string>()
  return data.memories.filter((m) => {
    if (
      !m ||
      !text(m.id) ||
      !/^[\w-]{1,32}$/.test(m.id) ||
      ids.has(m.id) ||
      (m.date !== undefined && !dateOK(m.date)) ||
      (m.dateLabel !== undefined && !text(m.dateLabel)) ||
      !text(m.caption) ||
      !text(m.alt) ||
      (m.title !== undefined && typeof m.title !== 'string') ||
      (!(m.thumbKey === 'blank' && m.displayKey === 'blank') &&
        (!imageKey(m.thumbKey) || !imageKey(m.displayKey))) ||
      !size(m.width) ||
      !size(m.height) ||
      !focus(m.focalX) ||
      !focus(m.focalY) ||
      (m.tile !== undefined && !(Number.isInteger(m.tile) && m.tile >= 0 && m.tile < 8))
    )
      return false
    ids.add(m.id)
    return true
  })
}
