<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import type { InputImage } from '@/types'

const props = defineProps<{
  images: InputImage[]
}>()

const emit = defineEmits<{
  'update:images': [value: InputImage[]]
}>()

const fileInput = ref<HTMLInputElement | null>(null)
const dragOver = ref(false)
const error = ref<string | null>(null)

const MAX_BYTES = 8 * 1024 * 1024

async function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })
}

async function acceptFiles(files: FileList | null | undefined) {
  error.value = null
  if (!files || files.length === 0) return
  const collected: InputImage[] = []
  for (const f of Array.from(files)) {
    if (!f.type.startsWith('image/')) {
      error.value = `跳过非图片: ${f.name}`
      continue
    }
    if (f.size > MAX_BYTES) {
      error.value = `${f.name} 超过 8MB,已跳过`
      continue
    }
    const dataUrl = await readAsDataUrl(f)
    collected.push({ name: f.name, dataUrl })
  }
  if (collected.length > 0) emit('update:images', [...props.images, ...collected])
}

function onPick() {
  fileInput.value?.click()
}
function onChange(e: Event) {
  const files = (e.target as HTMLInputElement).files
  void acceptFiles(files)
  if (fileInput.value) fileInput.value.value = ''
}
function onDrop(e: DragEvent) {
  dragOver.value = false
  void acceptFiles(e.dataTransfer?.files)
}
function onPaste(e: ClipboardEvent) {
  if (!e.clipboardData?.files || e.clipboardData.files.length === 0) return
  void acceptFiles(e.clipboardData.files)
}

function removeAt(idx: number) {
  emit('update:images', props.images.filter((_, i) => i !== idx))
}

function clearAll() {
  emit('update:images', [])
}

onMounted(() => {
  window.addEventListener('paste', onPaste)
})
onUnmounted(() => {
  window.removeEventListener('paste', onPaste)
})
</script>

<template>
  <div class="card p-5 sm:p-6">
    <div class="mb-3 flex items-center justify-between">
      <h2 class="flex items-center gap-2 text-sm font-semibold text-slate-800 sm:text-base">
        <svg
          class="h-5 w-5 text-brand-500"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
        参考图像
      </h2>
      <span class="text-[10px] font-medium uppercase tracking-wider text-slate-400">
        支持多张
      </span>
    </div>
    <p class="mb-3 text-xs leading-relaxed text-slate-400">
      拖入、点击或
      <kbd class="rounded border border-slate-200 bg-slate-100 px-1 font-mono text-[10px]">Ctrl+V</kbd>
      粘贴(可多选)。
    </p>

    <input
      ref="fileInput"
      type="file"
      accept="image/*"
      multiple
      class="hidden"
      @change="onChange"
    />

    <div
      class="cursor-pointer rounded-2xl border-2 border-dashed py-6 px-4 text-center transition-all"
      :class="
        dragOver
          ? 'border-brand-400 bg-brand-50/40'
          : 'border-slate-200 bg-slate-50/60 hover:border-brand-400 hover:bg-brand-50/30'
      "
      @click="onPick"
      @dragover.prevent="dragOver = true"
      @dragleave.prevent="dragOver = false"
      @drop.prevent="onDrop"
    >
      <div class="flex flex-col items-center gap-2">
        <div
          class="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-brand-500 shadow-sm ring-1 ring-slate-200"
        >
          <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
            />
          </svg>
        </div>
        <p class="text-sm font-medium text-slate-600">点击 · 拖入 · 粘贴</p>
        <p class="text-[11px] text-slate-400">PNG / JPG / WebP · 最大 8MB</p>
      </div>
    </div>

    <div v-if="images.length > 0" class="mt-3 grid grid-cols-3 gap-2">
      <figure
        v-for="(img, idx) in images"
        :key="idx"
        class="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
      >
        <img :src="img.dataUrl" :alt="img.name" class="block h-full w-full object-cover" />
        <button
          type="button"
          class="absolute right-1 top-1 hidden h-6 w-6 items-center justify-center rounded-full bg-white/95 text-slate-600 shadow-sm ring-1 ring-slate-200 hover:text-rose-500 group-hover:flex"
          aria-label="移除"
          @click.stop="removeAt(idx)"
        >
          <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </figure>
    </div>

    <div v-if="images.length > 0" class="mt-3 flex items-center justify-between text-xs">
      <span class="text-slate-500">已选 {{ images.length }} 张</span>
      <button type="button" class="text-slate-500 hover:text-rose-500" @click="clearAll">
        全部清除
      </button>
    </div>

    <p v-if="error" class="mt-2 text-xs text-rose-500">{{ error }}</p>
  </div>
</template>
