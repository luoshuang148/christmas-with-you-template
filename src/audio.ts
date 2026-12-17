import { ref } from 'vue'
import soundtrack from './music/winter.mp3'

// 共用一个短采样。先是爆裂声和低沉的回响，再散成零星的火花。
function makeBurst(ctx: AudioContext) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, Math.ceil(rate * 1.45), rate)
  const data = buffer.getChannelData(0)
  let rumble = 0, spark = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / rate
    const noise = Math.random() * 2 - 1
    rumble += (noise - rumble) * (1 - Math.exp(-1400 / rate))
    spark *= Math.exp(-320 / rate)
    if (t > 0.12 && Math.random() < 55 / rate) spark = Math.random() * 0.25
    const thump = Math.sin(2 * Math.PI * (78 * t + 4 * (1 - Math.exp(-26 * t))))
    data[i] = Math.min(1, t * 900) * (
      noise * (0.43 * Math.exp(-42 * t) + spark * Math.exp(-3 * t)) +
      thump * 0.36 * Math.exp(-14 * t) + 1.55 * rumble * Math.exp(-4.6 * t)
    )
  }
  return buffer
}

export function soundtrackPlayer() {
  const playing = ref(false)
  const failed = ref(false)
  let wanted = false,
    quiet = false,
    request = 0
  // 封面仅预取音轨。点亮时在点击事件内创建音频图并播放。
  const track = new Audio()
  track.preload = 'auto'
  track.src = soundtrack
  let prepared = false
  let ctx: AudioContext | undefined
  let master: GainNode | undefined

  let sample: AudioBuffer | undefined
  const bursts = new Set<AudioBufferSourceNode>()
  function stopBursts() {
    for (const source of bursts) source.stop()
    bursts.clear()
  }
  function explode(size: number) {
    if (!ctx || !master || !playing.value || ctx.state !== 'running') return
    const source = ctx.createBufferSource()
    source.buffer = sample ??= makeBurst(ctx)
    source.playbackRate.value = 1.36 - size * 0.48 + Math.random() * 0.06
    const gain = ctx.createGain()
    gain.gain.value = 0.65 * size
    source.connect(gain).connect(master)
    source.onended = () => {
      bursts.delete(source)
      source.disconnect()
      gain.disconnect()
    }
    bursts.add(source)
    source.start()
  }

  function soften(value: boolean) {
    quiet = value
    const level = quiet ? 0.242 : 0.44
    if (ctx && master) master.gain.setTargetAtTime(level, ctx.currentTime, 0.13)
    else if (prepared) track.volume = level
  }
  function status() {
    playing.value = !track.paused && !track.error && (!ctx || ctx.state === 'running')
  }
  function pause() {
    stopBursts()
    track.pause()
    playing.value = false
    void ctx?.suspend().catch(() => {})
  }
  function unavailable() {
    pause()
    failed.value = true
    wanted = false
  }
  function prepare() {
    prepared = true
    track.loop = true
    track.onplaying = status
    track.onpause = status
    track.onerror = unavailable
    try {
      ctx = new AudioContext()
      master = ctx.createGain()
      master.gain.value = 0
      master.connect(ctx.destination)
      ctx.createMediaElementSource(track).connect(master)
      ctx.onstatechange = status
    } catch {
      // 无 Web Audio 时仍允许原生媒体播放。
      void ctx?.close()
      ctx = undefined
      master = undefined
    }
  }
  async function play(on: boolean, hidden = document.hidden) {
    const id = ++request
    wanted = on
    failed.value = false
    if (!wanted || hidden) {
      pause()
      return
    }
    try {
      if (!prepared) prepare()
      if (track.error) track.load()
      soften(quiet)
      await Promise.all([ctx?.resume(), track.play()])
      if (id === request) status()
    } catch {
      if (id === request) unavailable()
    }
  }
  return {
    playing,
    failed,
    play,
    soften,
    explode,
    stopBursts,
    reset() {
      void play(false)
      if (track.currentTime > 0) track.currentTime = 0
    },
    visibility: (hidden: boolean) => play(wanted, hidden),
    dispose() {
      request++
      track.onplaying = track.onpause = track.onerror = null
      track.pause()
      track.removeAttribute('src')
      track.load()
      if (ctx) {
        ctx.onstatechange = null
        void ctx.close()
      }
    },
  }
}
