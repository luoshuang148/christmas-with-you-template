<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { readAlbum, type Memory } from './content'
import { constellation } from './scene/shape'
import { stage, type Chapter } from './scene/stage'
import { soundtrackPlayer } from './audio'
import Unlock from './ui/Unlock.vue'
import Icon from './ui/Icon.vue'
import Photo from './ui/Photo.vue'

const root = ref<HTMLElement>(),
  reader = ref<HTMLElement>()
const album = ref<Memory[]>([])
const unlock = ref<InstanceType<typeof Unlock>>()
const wish = ref('')
const lines = computed(() => wish.value.split('\n').filter(Boolean))
const privateMode = ref(false)
const unlocked = ref(false)
const albumError = ref(false)
const loading = ref(false)
const treePhoto: Memory = {
  id: 'preview',
  thumbKey: 'blank',
  displayKey: 'blank',
  alt: '圣诞树上的小相片',
  width: 1,
  height: 1,
  caption: '',
}
const readIds = ref(new Set<string>())
const narrow = ref(window.innerWidth < 760)
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const audio = soundtrackPlayer()
const messageVisible = ref(false)
const { playing, failed } = audio
const soundEnabled = ref(true)
const state = reactive({
  chapter: 'cover' as Chapter,
  index: 0,
  rotation: 0,
  drag: 0,
  replay: 0,
  heart: 0,
  touching: false,
  hidden: document.hidden,
  reduced: motion.matches,
  simple: false,
  explode: audio.explode,
  reveal() {
    messageVisible.value = true
  },
  fallback() {
    state.simple = true
  },
  finish() {
    if (state.chapter === 'drawing') show(state.reduced || state.simple ? 'tree' : 'intro')
    else if (state.chapter === 'intro') show('tree')
  },
})
const page = computed(() => state.chapter)
const coverVisible = computed(() => page.value === 'cover' || page.value === 'drawing')
const soundOn = computed(() => (page.value === 'cover' ? soundEnabled.value : playing.value))
const current = computed(() => album.value[state.index])
const last = computed(() => state.index === album.value.length - 1)
const lights = computed(() => {
  const slots = constellation(album.value.map((m) => m.date || m.dateLabel || m.id))
  return album.value
    .map((m, i) => ({ memory: m, i, ...slots[i] }))
    .filter(({ memory }) => readIds.value.has(memory.id))
})
const cards = computed(() => {
  if (privateMode.value && !unlocked.value) return [{ memory: treePhoto, i: 0 }]
  const radius = page.value === 'gallery' ? (narrow.value ? 1 : 2) : 0
  return album.value
    .map((memory, i) => ({ memory, i }))
    .filter(({ i }) => Math.abs(i - state.index) <= radius)
})
const showCards = computed(() => ['intro', 'tree', 'gallery'].includes(page.value))
const isReader = computed(() => ['detail', 'wish'].includes(page.value))
const pad = (n: number) => String(n).padStart(2, '0')
const count = computed(() => pad(state.index + 1) + ' / ' + pad(album.value.length))
let scene: ReturnType<typeof stage>
let noticeTimer = 0
const notice = ref(false)
watch(failed, (value) => {
  clearTimeout(noticeTimer)
  notice.value = value
  if (value)
    noticeTimer = window.setTimeout(() => {
      notice.value = false
    }, 2800)
})
let depth = 0,
  pending = false,
  detailScroll = 0
const pages: Chapter[] = ['tree']
let expiry = 0
let generation = 0
async function initialize() {
  albumError.value = false
  try {
    const res = await fetch('/sample/entry.json', { signal: AbortSignal.timeout(5000) })
    if (!res.ok) throw Error()
    const entry = await res.json()
    privateMode.value = entry.locked !== false
    if (!privateMode.value) await loadAlbum()
  } catch {
    albumError.value = true
  }
}
async function loadAlbum() {
  const id = ++generation
  loading.value = true
  albumError.value = false
  try {
    const res = await fetch('/sample/album.json', { signal: AbortSignal.timeout(8000) })
    if (!res.ok) throw Error()
    const data = await res.json()
    const valid = readAlbum(data)
    if (!valid.length) throw Error()
    if (id !== generation) return
    state.index = 0
    album.value = valid
    albumError.value = valid.length !== data.memories.length
    wish.value = typeof data.wish === 'string' ? data.wish : ''
    if (privateMode.value && !unlocked.value) {
      unlocked.value = true
      expiry = window.setTimeout(lock, 29 * 60 * 1000)
      go('gallery')
    }
  } catch {
    if (id === generation) {
      if (privateMode.value) lock()
      albumError.value = true
    }
  } finally {
    if (id === generation) loading.value = false
  }
}
function openGallery() {
  if (loading.value) return
  if (privateMode.value && !unlocked.value) unlock.value?.open()
  else if (current.value) go('gallery')
}
function lock() {
  if (!privateMode.value) return
  generation++
  clearTimeout(expiry)
  loading.value = unlocked.value = false
  album.value = []
  readIds.value.clear()
  wish.value = ''
  state.index = 0
  depth = 0
  pages.length = 1
  pending = false
  history.replaceState({ depth }, '')
  if (page.value !== 'cover') show('tree')
  void fetch('/sample/logout', {
    method: 'POST',
    headers: { 'X-Album': '1' },
    referrerPolicy: 'same-origin',
    keepalive: true,
  }).catch(() => {})
}
function show(next: Chapter, back = false) {
  const from = page.value
  const card =
    next === 'detail' && from === 'gallery' && !state.simple && !state.reduced
      ? root.value?.querySelector('.print[data-focus] .photo')?.getBoundingClientRect()
      : null
  if (from === 'detail') detailScroll = reader.value?.scrollTop ?? 0
  state.chapter = next

  if (next === 'wish') state.replay++
  audio.soften(next === 'detail')
  nextTick(() => {
    const anchor =
      back && from === 'wish' && (next === 'gallery' || next === 'detail') ? '.show-wish' : '[data-focus]'
    if (card) {
      const mount = root.value?.querySelector<HTMLElement>('.mount')
      if (mount && mount.animate) {
        const end = mount.getBoundingClientRect()
        const x = card.x - end.x + (card.width - end.width) / 2
        const y = card.y - end.y + (card.height - end.height) / 2
        mount.animate(
          [
            {
              transform:
                'translate(' +
                x +
                'px,' +
                y +
                'px) scale(' +
                Math.min(card.width / end.width, card.height / end.height) +
                ')',
            },
            { transform: 'none' },
          ],
          { duration: 480, easing: 'cubic-bezier(.2,.75,.25,1)' },
        )
      }
    }
    const focus =
      from === 'detail' && next === 'tree' && back
        ? root.value?.querySelectorAll<HTMLButtonElement>('.memory-light')[
            lights.value.findIndex((l) => l.i === state.index)
          ]
        : root.value?.querySelector<HTMLElement>(anchor)
    focus?.focus({ preventScroll: true })
    if (reader.value) reader.value.scrollTop = back ? detailScroll : 0
  })
}
watch(
  [page, current],
  ([chapter, memory]) => {
    if (chapter === 'detail' && memory) readIds.value.add(memory.id)
  },
  { flush: 'post' },
)
watch(last, (atEnd) => {
  if (atEnd && wish.value && document.fonts) {
    void document.fonts.load('1em Keepsake').catch(() => {})
    void document.fonts.load('1em Festive').catch(() => {})
  }
})
function revisit(i: number) {
  state.index = i
  go('detail')
}
function cover() {
  if (unlocked.value || loading.value) lock()
  audio.reset()
  show('cover')
  state.rotation = 0
}
function toggleSound() {
  soundEnabled.value = !soundOn.value
  if (page.value !== 'cover') void audio.play(soundEnabled.value)
}
function enter() {
  if (page.value !== 'cover') return
  void audio.play(soundEnabled.value)
  history.replaceState({ depth: 0 }, '')
  show(state.reduced || state.simple ? 'tree' : 'drawing')
}
function go(next: Chapter) {
  if (pending || page.value === next) return
  depth++
  pages.length = depth
  pages.push(next)
  history.pushState({ depth }, '')
  show(next)
}
function back(home = false) {
  if (pending || !depth) return
  pending = true
  history.go(home ? -depth : -1)
}
function pop(e: PopStateEvent) {
  unlock.value?.close()
  pending = false
  const target = e.state?.depth
  if (typeof target !== 'number' || !pages[target] || page.value === 'cover') return
  const returning = target < depth
  depth = target
  show(pages[depth], returning)
}
function move(dir: number) {
  if (dir > 0 && last.value && wish.value) {
    go('wish')
    return
  }
  const i = state.index + dir
  if (!album.value[i] || pending) return
  state.index = i
  if (page.value === 'detail' && !state.reduced && !state.simple) {
    nextTick(() => {
      reader.value?.querySelector('.memory')?.animate(
        [
          { transform: 'translateX(' + dir * 32 + 'px)', opacity: 0.25 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 300, easing: 'ease-out' },
      )
    })
  }
  if (reader.value) reader.value.scrollTop = 0
  const active = document.activeElement
  if (active instanceof HTMLButtonElement && active.closest('nav')) {
    nextTick(() => {
      if (!active.isConnected) {
        root.value?.querySelector<HTMLButtonElement>('.show-wish')?.focus({ preventScroll: true })
      } else if (active.disabled)
        root.value?.querySelector<HTMLButtonElement>('nav button:enabled')?.focus({ preventScroll: true })
    })
  }
  if (page.value === 'gallery' && document.activeElement?.classList.contains('print'))
    nextTick(() =>
      root.value?.querySelector<HTMLElement>('.print[data-focus]')?.focus({ preventScroll: true }),
    )
}
function key(e: KeyboardEvent) {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (e.key === 'Escape') {
    if (page.value === 'drawing' || page.value === 'intro') state.finish()
    else back()
  }
  if (e.key === 'Tab' && isReader.value) {
    const buttons = root.value!.querySelectorAll<HTMLElement>('button:not([disabled]):not([tabindex="-1"])')
    const first = buttons[0],
      end = buttons[buttons.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      end?.focus()
    } else if (!e.shiftKey && document.activeElement === end) {
      e.preventDefault()
      first?.focus()
    }
  }
  if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    const dir = e.key === 'ArrowLeft' ? -1 : 1
    if (page.value === 'tree') state.rotation += dir * 0.28
    if (page.value === 'gallery' || page.value === 'detail') move(dir)
    if (page.value === 'wish' && dir < 0) back()
  }
}
let pointer = -1,
  originX = 0,
  originY = 0,
  rotation = 0,
  dragging = false,
  suppress = false
function down(e: PointerEvent) {
  if (!e.isPrimary) {
    resetPointer()
    suppress = true
    return
  }
  suppress = false
  if (e.button !== 0 || !['tree', 'gallery', 'detail', 'wish'].includes(page.value)) return
  const target = e.target as HTMLElement
  if (target.closest('button:not(.print):not(.memory-light)')) return
  state.touching = true
  pointer = e.pointerId
  originX = e.clientX
  originY = e.clientY
  rotation = state.rotation
  dragging = false
}
function drag(e: PointerEvent) {
  if (e.pointerId !== pointer) return
  const dx = e.clientX - originX,
    dy = e.clientY - originY
  if (Math.hypot(dx, dy) > 8) suppress = true
  if (!dragging && Math.abs(dx) > 8 && Math.abs(dx) > 1.3 * Math.abs(dy)) {
    dragging = true
    if (root.value?.hasPointerCapture(pointer) === false) root.value.setPointerCapture(pointer)
  }
  if (!dragging) return
  if (page.value === 'tree') state.rotation = rotation + (dx / innerWidth) * Math.PI * 0.5
  else
    state.drag = Math.min(
      1,
      Math.max(
        -1,
        -dx /
          Math.min(
            innerWidth * (innerHeight >= innerWidth && innerWidth <= 730 ? 0.69 : 0.62),
            innerHeight * 0.425,
            320,
          ),
      ),
    )
}
function release(e: PointerEvent) {
  if (e.pointerId !== pointer) return
  if (dragging && e.type === 'pointerup' && Math.abs(state.drag) > 0.25) {
    if (page.value === 'wish') {
      if (state.drag < 0) back()
    } else if (page.value === 'gallery' || page.value === 'detail') move(Math.sign(state.drag))
  }
  resetPointer()
}
function resetPointer() {
  state.touching = false
  pointer = -1
  state.drag = 0
  dragging = false
}
function prevent(e: MouseEvent) {
  if (e.detail && suppress) {
    e.stopPropagation()
    e.preventDefault()
    suppress = false
  }
}
async function checkSession() {
  if (!unlocked.value) return
  const id = generation
  const res = await fetch('/sample/session', { signal: AbortSignal.timeout(5000) }).catch(() => null)
  if (id === generation && res?.status !== 204) lock()
}
async function visibility(event: Event) {
  resetPointer()
  const hidden = event.type === 'pagehide' || document.hidden
  if (hidden) {
    state.hidden = true
    unlock.value?.close()
    void audio.visibility(true)
    if (privateMode.value && (loading.value || (event.type === 'pagehide' && unlocked.value))) lock()
    return
  }
  if (!state.hidden) return
  await checkSession()
  if (document.hidden) return
  state.hidden = false
  void audio.visibility(false)
}
function resize() {
  narrow.value = window.innerWidth < 760
}
function preference() {
  state.reduced = motion.matches
}
watch([page, () => state.replay], () => {
  audio.stopBursts()
  messageVisible.value = false
})
watch(() => state.reduced || state.simple, (still) => {
  if (still) audio.stopBursts()
})
watch(state, () => scene?.update(), { flush: 'post' })
watch(album, () => scene?.update(), { flush: 'post' })
onMounted(() => {
  scene = stage(root.value!, state)
  void initialize()
  window.addEventListener('keydown', key)
  window.addEventListener('popstate', pop)
  window.addEventListener('resize', resize)
  window.addEventListener('pagehide', visibility)
  window.addEventListener('pageshow', visibility)
  document.addEventListener('visibilitychange', visibility)
  motion.addEventListener('change', preference)
})
onUnmounted(() => {
  clearTimeout(noticeTimer)
  clearTimeout(expiry)
  scene.destroy()
  audio.dispose()
  window.removeEventListener('keydown', key)
  window.removeEventListener('popstate', pop)
  window.removeEventListener('resize', resize)
  window.removeEventListener('pagehide', visibility)
  window.removeEventListener('pageshow', visibility)
  document.removeEventListener('visibilitychange', visibility)
  motion.removeEventListener('change', preference)
})
</script>

<template>
  <main
    ref="root"
    :class="[page, { still: state.reduced || state.simple, hidden: state.hidden }]"
    @pointerdown="down"
    @pointermove="drag"
    @pointerup="release"
    @pointercancel="release"
    @lostpointercapture.self="release"
    @click.capture="prevent"
  >
    <div class="mist"></div>
    <canvas class="sky" aria-hidden="true"></canvas>
    <canvas class="webgl" aria-hidden="true"></canvas>
    <canvas class="flat" aria-hidden="true"></canvas>
    <div class="ground"></div>
    <header>
      <div v-if="coverVisible" class="date">
        <svg width="32" height="36" viewBox="-18 -18 36 36" aria-hidden="true">
          <path
            v-for="i in 6"
            :key="i"
            :transform="'rotate(' + i * 60 + ')'"
            d="M0 -17V0M-4 -13L0 -9 4 -13M-5 -7L0 -4 5 -7"
            stroke="currentColor"
            fill="none"
            stroke-width="1.1"
          />
        </svg>
        {{ new Date().getFullYear() }} <i>·</i> 12 <i>·</i> 24
      </div>
      <button v-else-if="page === 'gallery'" class="text" @click="back()">
        <Icon name="back" />回到树下
      </button>
      <button v-else-if="isReader" class="circle" data-focus aria-label="返回上一页" @click="back()">
        <Icon name="back" />
      </button>
      <button v-else-if="page === 'intro'" class="text" data-focus @click="state.finish()">
        跳过 <Icon name="right" />
      </button>
      <button v-else class="text" @click="cover"><Icon name="back" />封面</button>
      <div class="tools">
        <button v-if="unlocked" class="circle" aria-label="锁定相册" title="锁定相册" @click="lock">
          <Icon name="lock" />
        </button>
        <button
          v-if="!state.simple"
          class="circle"
          :title="state.reduced ? '开启动画' : '减少动态效果'"
          :aria-label="state.reduced ? '开启动画' : '减少动态效果'"
          @click="state.reduced = !state.reduced"
        >
          <Icon :name="state.reduced ? 'play' : 'pause'" />
        </button>
        <button
          class="circle"
          :title="soundOn ? '静音' : '打开声音'"
          :aria-label="soundOn ? '静音' : '打开声音'"
          @click="toggleSound"
        >
          <Icon :name="soundOn ? 'sound' : 'muted'" />
        </button>
      </div>
    </header>
    <span v-if="notice" role="status" class="status">音乐暂时无法播放</span>
    <div class="crown" aria-hidden="true"><span class="shine"></span></div>
    <Unlock ref="unlock" @granted="loadAlbum" />

    <section v-if="coverVisible" class="cover-layout">
      <div class="titles">
        <h1>Christmas<br /><em>With You</em></h1>
        <p class="subtitle"><span></span>与你的圣诞<span></span></p>
      </div>
      <div class="actions">
        <button v-if="page === 'cover'" data-focus class="gold" @click="enter">
          <Icon name="star" />点亮圣诞
        </button>
        <button v-else data-focus class="text skip-drawing" @click="state.finish()">
          跳过 <Icon name="right" />
        </button>
      </div>
    </section>

    <template v-if="page === 'tree'">
      <button
        v-for="{ memory, i, x, y } in lights"
        :key="memory.id"
        class="memory-light"
        :style="{ '--sx': x, '--sy': y - 0.64 }"
        :aria-label="'重温' + (memory.title || memory.alt)"
        @click="revisit(i)"
      >
        <Icon name="star" />
      </button>
    </template>

    <template v-if="showCards">
      <button
        v-for="{ memory, i } in cards"
        :key="memory.id"
        class="print"
        :data-index="i"
        :data-focus="page === 'gallery' && state.index === i ? '' : undefined"
        :disabled="page === 'intro'"
        :aria-label="
          page === 'tree'
            ? '打开回忆相册'
            : (state.index === i ? '阅读' : '选中') + (memory.title || memory.alt)
        "
        @click="page === 'tree' ? openGallery() : state.index === i ? go('detail') : move(i - state.index)"
      >
        <span class="string"></span>
        <Photo :memory="memory" @unavailable="checkSession" />
        <span v-if="page === 'gallery'" class="caption"
          ><Icon v-if="readIds.has(memory.id)" name="star" />{{
            memory.title || memory.date || memory.dateLabel
          }}</span
        >
      </button>
    </template>
    <footer v-if="page === 'tree'">
      <div class="tree-actions">
        <button
          v-if="privateMode || current"
          class="outline"
          data-focus
          :disabled="loading"
          @click="openGallery"
        >
          <Icon name="photo" />{{ loading ? '正在打开…' : '打开回忆' }}
        </button>
        <span v-else-if="!albumError" role="status">正在取回相片…</span>
        <button class="circle together" title="双星相遇" aria-label="双星相遇" @click="state.heart++">
          <Icon name="heart" />
        </button>
      </div>
      <button
        v-if="albumError"
        class="text"
        @click="unlocked ? loadAlbum() : privateMode ? openGallery() : initialize()"
      >
        相册加载不完整，重试
      </button>
    </footer>
    <footer v-if="page === 'gallery'" class="album-controls">
      <button class="outline" @click="go('detail')">阅读回忆 <Icon name="right" /></button>
    </footer>

    <section v-if="page === 'detail' && current" ref="reader" class="reader" aria-label="回忆">
      <article :key="current.id" class="memory">
        <div class="mount"><Photo :memory="current" full @unavailable="checkSession" /></div>
        <div class="story">
          <small v-if="current.date || current.dateLabel">
            <Icon name="star" />{{ current.date?.replaceAll('-', ' · ') || current.dateLabel }}
          </small>
          <h2 v-if="current.title">{{ current.title }}</h2>
          <p>{{ current.caption }}</p>
        </div>
      </article>
    </section>
    <nav v-if="['gallery', 'detail'].includes(page) && (album.length > 1 || wish)" aria-label="切换回忆">
      <button class="circle" :disabled="!state.index" aria-label="上一张" @click="move(-1)">
        <Icon name="left" />
      </button>
      <span aria-live="polite">{{ count }}</span>
      <button v-if="last && wish" class="show-wish" aria-label="看烟花" @click="move(1)">
        <Icon name="star" /><span><span class="swipe-label">左滑</span>看烟花</span><Icon name="right" />
      </button>
      <button v-else class="circle" :disabled="last" aria-label="下一张" @click="move(1)">
        <Icon name="right" />
      </button>
    </nav>

    <section v-if="page === 'wish' && wish" class="finale">
      <article v-if="messageVisible" class="message">
        <em>Merry Christmas</em>
        <h2>{{ lines[0] }}</h2>
        <p v-for="(line, index) in lines.slice(1)" :key="index" :style="{ '--order': index }">{{ line }}</p>
      </article>
      <div class="final-controls">
        <button class="text" @click="state.replay++"><Icon name="replay" />再看一次</button>
        <button class="text" @click="back(true)"><Icon name="tree" />回到树下</button>
      </div>
    </section>
  </main>
</template>
