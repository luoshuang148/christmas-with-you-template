// 一个可见组件持有一个请求。离开可见窗口即取消，挂载期间最多两个并发解码。
interface Job {
  run: () => void
}
const waiting: Job[] = []
const active = new Set<Job>()
function drain() {
  while (active.size < 2 && waiting.length) {
    const job = waiting.shift()!
    active.add(job)
    job.run()
  }
}

export function decodeImage(key: string, priority: boolean, done: (src?: string) => void) {
  const image = new Image()
  let cancelled = false
  let timeout = 0
  const job = {
    run() {
      image.src = '/sample/' + key
      timeout = window.setTimeout(() => {
        image.removeAttribute('src')
      }, 8000)
      image
        .decode()
        .then(
          () => {
            if (!cancelled) done(image.src)
          },
          () => {
            if (!cancelled) done()
          },
        )
        .finally(() => {
          clearTimeout(timeout)
          active.delete(job)
          drain()
        })
    },
  }
  if (priority) waiting.unshift(job)
  else waiting.push(job)
  drain()
  return () => {
    cancelled = true
    clearTimeout(timeout)
    const i = waiting.indexOf(job)
    if (i >= 0) waiting.splice(i, 1)
    if (active.delete(job)) image.removeAttribute('src')
    drain()
  }
}
