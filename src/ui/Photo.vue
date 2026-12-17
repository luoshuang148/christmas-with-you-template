<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { decodeImage } from '../content/images'
import type { Memory } from '../content'

const props = defineProps<{ memory: Memory; full?: boolean }>()
const emit = defineEmits<{ unavailable: [] }>()
const ready = ref(''),
  failed = ref(false)
const pending: Array<() => void> = []
function clear() {
  for (const cancel of pending.splice(0)) cancel()
}
function load() {
  clear()
  failed.value = false
  ready.value = ''
  const { displayKey, thumbKey } = props.memory
  if (displayKey === 'blank' && thumbKey === 'blank') return
  if (props.full && thumbKey !== displayKey) {
    pending.push(
      decodeImage(thumbKey, true, (src) => {
        if (!ready.value && src) ready.value = src
      }),
    )
  }
  pending.push(
    decodeImage(props.full ? displayKey : thumbKey, !!props.full, (src) => {
      if (src) ready.value = src
      else {
        failed.value = true
        emit('unavailable')
      }
    }),
  )
}
watch(() => props.memory, load, { immediate: true })
onUnmounted(clear)
</script>
<template>
  <span class="photo" :class="{ full }" :style="{ '--ratio': memory.width / memory.height }">
    <img
      v-if="ready"
      :key="ready"
      :src="ready"
      :alt="memory.alt"
      draggable="false"
      :style="
        memory.tile !== undefined
          ? {
              width: '404%',
              height: '202%',
              maxWidth: 'none',
              position: 'absolute',
              left: -101 * (memory.tile % 4) - 0.5 + '%',
              top: -101 * Math.floor(memory.tile / 4) - 0.5 + '%',
            }
          : {
              objectPosition: full
                ? 'center'
                : (memory.focalX ?? 0.5) * 100 + '% ' + (memory.focalY ?? 0.5) * 100 + '%',
            }
      "
    />
    <span v-else-if="memory.displayKey === 'blank'" role="img" :aria-label="memory.alt"></span>
    <span v-else>{{ failed ? memory.alt : '✧' }}</span>
    <button v-if="failed && full" class="retry" @click.stop="load">重新载入</button>
  </span>
</template>
