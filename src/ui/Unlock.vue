<script setup lang="ts">
import { ref } from 'vue'
import Icon from './Icon.vue'

const emit = defineEmits<{ granted: [] }>()
const dialog = ref<HTMLDialogElement>()
const field = ref<HTMLInputElement>()
const pin = ref('')
const busy = ref(false)
const error = ref('')
let request: AbortController | undefined
function open() {
  error.value = ''
  pin.value = ''
  dialog.value?.showModal()
  field.value?.focus()
}
function close() {
  request?.abort()
  pin.value = ''
  dialog.value?.close()
}
function updatePin(event: Event) {
  const input = event.target as HTMLInputElement
  input.value = input.value.replace(/[^0-9]/g, '')
  pin.value = input.value
  error.value = ''
}
async function submit() {
  if (busy.value || pin.value.length !== 4) return
  busy.value = true
  error.value = ''
  request = new AbortController()
  const controller = request
  const timer = window.setTimeout(() => controller.abort(), 8000)
  const signal = controller.signal
  try {
    const res = await fetch('/sample/unlock', {
      method: 'POST',
      headers: { 'X-Album': '1' },
      body: pin.value,
      referrerPolicy: 'same-origin',
      signal,
    })
    if (signal.aborted) return
    if (res.status === 204) {
      dialog.value?.close()
      emit('granted')
      return
    }
    if (res.status === 429) {
      const minutes = Math.ceil(Number(res.headers.get('Retry-After')) / 60)
      error.value = minutes > 1 ? '请在 ' + minutes + ' 分钟后再试' : '请稍后再试'
    } else if (res.status === 401) {
      error.value = '密码不对，再试一次吧'
    } else throw Error()
  } catch {
    if (dialog.value?.open) error.value = '暂时无法验证，请稍后再试'
  } finally {
    clearTimeout(timer)
    pin.value = ''
    busy.value = false
    if (dialog.value?.open) field.value?.focus()
  }
}
defineExpose({ open, close })
</script>

<template>
  <dialog ref="dialog" aria-labelledby="unlock-title" @cancel.prevent="close" @keydown.stop>
    <form @submit.prevent="submit">
      <button type="button" class="close" aria-label="取消" @click="close"><Icon name="close" /></button>
      <Icon name="star" />
      <h2 id="unlock-title">打开回忆</h2>
      <label for="pin">输入四位密码</label>
      <input
        id="pin"
        ref="field"
        type="password"
        inputmode="numeric"
        autocomplete="off"
        autofocus
        maxlength="4"
        pattern="[0-9]{4}"
        enterkeyhint="go"
        required
        :readonly="busy"
        :value="pin"
        aria-describedby="pin-status"
        @input="updatePin"
      />
      <div id="pin-status" role="status">{{ error }}</div>
      <button type="submit" class="gold" :disabled="busy || pin.length !== 4">
        {{ busy ? '验证中…' : '进入相册' }}
      </button>
    </form>
  </dialog>
</template>

<style scoped>
dialog {
  background: radial-gradient(ellipse at top, #163732, #051816 76%);
  color: var(--gold);
  border: 1px solid #d6b47878;
  box-shadow:
    inset 0 0 0 5px #071b1b,
    inset 0 0 0 6px #f3d49225,
    0 22px 64px #0009;
  width: min(88vw, 340px);
  max-height: 90dvh;
  border-radius: 22px;
  padding: clamp(16px, 5dvh, 40px) 24px;
  text-align: center;
}
dialog::backdrop {
  background: #020b0ccc;
  backdrop-filter: blur(6px);
}
.close {
  position: absolute;
  top: 9px;
  right: 9px;
  width: 44px;
}
h2 {
  margin: 8px 0 12px;
  font-size: 28px;
  color: var(--paper);
}
label {
  font-size: 15px;
  letter-spacing: 0.12em;
}
input {
  display: block;
  margin: 18px auto 0;
  width: min(100%, 220px);
  height: 54px;
  border: 1px solid #ffe1a85e;
  border-radius: 11px;
  text-align: center;
  font: 25px system-ui;
  letter-spacing: 0.9em;
  text-indent: 0.9em;
  color: var(--paper);
  background: #0003;
}
input:focus {
  outline: 1px solid var(--gold);
}
[role='status'] {
  min-height: 40px;
  padding: 8px 0;
  font-size: 14px;
  color: #ffb8aa;
}
.gold:disabled {
  opacity: 0.55;
}
@media (max-height: 460px) {
  form > svg,
  h2 {
    display: none;
  }
  input {
    margin-top: 8px;
  }
}
</style>
