<script setup lang="ts">
defineProps<{ name: string }>()
const paths: Record<string, string> = {
  heart: 'M12 20.5C9 18 2 13.5 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 5.5-7 10-10 12.5Z',
  star: 'M12 1Q13 11 22 12Q13 13 12 23Q11 13 2 12Q11 11 12 1Z',
  muted: 'M10 5 5 9H2v6h3l5 4z M15 9l6 6m0-6-6 6',
  sound: 'M10 5 5 9H2v6h3l5 4z M15 9q3 3 0 6 M18 6q6 6 0 12',
  pause: 'M8 5v14M16 5v14',
  play: 'M6 4v16l13-8z',
  left: 'm15 5-7 7 7 7',
  right: 'm9 5 7 7-7 7',
  back: 'M21 12H3m7-7-7 7 7 7',
  close: 'm5 5 14 14M19 5 5 19',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 15v2',
  photo: 'M3 3h18v18H3z M3 16l5-5 4 4 3-3 6 6M15 8h.1',
  replay: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  tree: 'M12 2 6 10h3l-5 7h16l-5-7h3zM12 17v5',
}
</script>
<template>
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    :fill="name === 'star' ? 'currentColor' : 'none'"
    aria-hidden="true"
  >
    <path :d="paths[name]" />
  </svg>
</template>
