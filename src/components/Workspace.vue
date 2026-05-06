<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { GenerationParams, HistoryEntry } from '@/types'

const props = defineProps<{
  entries: HistoryEntry[]
  loading: boolean
  form: GenerationParams
  contextActive: boolean
}>()

const emit = defineEmits<{
  submit: []
  clear: []
  continueEdit: [imageUrl: string]
}>()

const chatRef = ref<HTMLElement | null>(null)

watch(
  () => [props.entries.length, props.loading],
  async () => {
    await nextTick()
    if (chatRef.value) {
      chatRef.value.scrollTo({ top: chatRef.value.scrollHeight, behavior: 'smooth' })
    }
  }
)

const isReady = computed(() => {
  if (!props.form.prompt.trim()) return false
  if (props.form.endpointMode === 'edits' && (!props.form.inputImages || props.form.inputImages.length === 0)) {
    return false
  }
  return true
})

function onSubmit() {
  if (!isReady.value || props.loading) return
  emit('submit')
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    onSubmit()
  }
}

function copyUrl(url: string) {
  navigator.clipboard.writeText(url).catch(() => {
    /* ignore */
  })
}

function downloadImage(url: string, name: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.target = '_blank'
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
</script>

<template>
  <div class="card relative flex h-[500px] flex-col overflow-hidden sm:h-[600px]">
    <header
      class="flex shrink-0 items-center justify-between border-b border-slate-100 bg-slate-50/50 px-5 py-4 sm:px-6"
    >
      <h2 class="flex items-center text-sm font-semibold text-slate-700">
        <span
          class="mr-2 h-2 w-2 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50"
        ></span>
        工作台
        <span
          v-if="contextActive"
          class="ml-3 inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-brand-700"
          title="本轮请求会带上 previous_response_id,模型有上下文记忆"
        >
          <svg class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
          </svg>
          对话上下文
        </span>
      </h2>
      <button
        v-if="entries.length > 0"
        type="button"
        class="flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-500"
        @click="emit('clear')"
      >
        <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
          />
        </svg>
        清空
      </button>
    </header>

    <div
      ref="chatRef"
      class="flex flex-1 flex-col gap-4 overflow-y-auto scroll-smooth p-4 sm:p-6"
    >
      <div
        v-if="entries.length === 0 && !loading"
        class="m-auto text-center text-slate-400"
      >
        <div class="mb-3 text-5xl opacity-20">🎨</div>
        <p class="text-sm">在下方输入 prompt,Enter 或点击纸飞机发送</p>
      </div>

      <template v-for="entry in entries" :key="entry.id">
        <div class="msg-user flex animate-slide-up justify-end">
          <div class="msg-bubble max-w-[80%] rounded-2xl px-4 py-2.5">
            <div
              v-if="entry.params.inputImages && entry.params.inputImages.length > 0"
              class="mb-2 grid grid-cols-3 gap-1"
            >
              <img
                v-for="(im, i) in entry.params.inputImages"
                :key="i"
                :src="im.dataUrl"
                :alt="im.name"
                class="aspect-square w-full rounded object-cover ring-1 ring-white/20"
              />
            </div>
            <p class="whitespace-pre-wrap break-words text-sm">{{ entry.params.prompt }}</p>
            <p class="mt-1 text-right text-[10px] text-white/70">
              {{ entry.params.endpointMode }} · {{ entry.params.size }} ·
              {{ formatTime(entry.createdAt) }}
            </p>
          </div>
        </div>

        <div class="msg-bot flex animate-slide-up justify-start">
          <div class="msg-bubble max-w-[80%] rounded-2xl px-3 py-3">
            <p v-if="entry.error" class="px-1 text-sm text-rose-500">⚠️ {{ entry.error }}</p>
            <div
              v-else-if="entry.result"
              class="grid gap-2"
              :class="entry.result.images.length > 1 ? 'grid-cols-2' : 'grid-cols-1'"
            >
              <figure
                v-for="(img, idx) in entry.result.images"
                :key="idx"
                class="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
              >
                <img
                  :src="img.url"
                  :alt="`out-${idx}`"
                  class="block h-auto w-full"
                  loading="lazy"
                />
                <figcaption
                  class="absolute inset-x-0 bottom-0 flex items-center justify-end gap-3 bg-gradient-to-t from-black/70 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100"
                >
                  <button
                    v-if="form.endpointMode !== 'responses'"
                    type="button"
                    class="flex items-center gap-1 text-[11px] font-medium text-white hover:text-brand-200"
                    title="把这张图作为参考图,自动切到图生图模式"
                    @click="emit('continueEdit', img.url)"
                  >
                    <svg class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    继续编辑
                  </button>
                  <button
                    type="button"
                    class="text-[11px] font-medium text-white hover:text-brand-200"
                    @click="copyUrl(img.url)"
                  >
                    复制 URL
                  </button>
                  <button
                    type="button"
                    class="text-[11px] font-medium text-white hover:text-brand-200"
                    @click="downloadImage(img.url, `image-${entry.id}-${idx}.png`)"
                  >
                    下载
                  </button>
                </figcaption>
              </figure>
            </div>
            <div v-else class="px-2 py-1 text-xs text-slate-400">等待结果…</div>
          </div>
        </div>
      </template>

      <div v-if="loading" class="msg-bot flex animate-fade-in justify-start">
        <div class="msg-bubble flex items-center gap-2 rounded-2xl px-4 py-3">
          <span class="h-2 w-2 animate-pulse rounded-full bg-brand-500"></span>
          <span
            class="h-2 w-2 animate-pulse rounded-full bg-brand-500"
            style="animation-delay: 0.15s"
          ></span>
          <span
            class="h-2 w-2 animate-pulse rounded-full bg-brand-500"
            style="animation-delay: 0.3s"
          ></span>
          <span class="ml-1 text-xs text-slate-500">生成中…</span>
        </div>
      </div>
    </div>

    <div
      class="z-10 shrink-0 border-t border-slate-100 bg-white p-3 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.02)] sm:p-5"
    >
      <div
        class="relative mx-auto flex max-w-4xl flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5 shadow-sm transition-all focus-within:border-brand-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-500/10"
      >
        <textarea
          v-model="form.prompt"
          rows="2"
          class="block w-full resize-none break-words border-none bg-transparent px-3 py-2 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-0"
          :placeholder="
            form.endpointMode === 'edits'
              ? '描述要在原图上做什么修改…'
              : '描述你要生成的画面内容…'
          "
          @keydown="onKeydown"
        ></textarea>
        <div class="flex items-center justify-between px-2 pb-1 pt-1">
          <span class="px-1 text-[10px] font-medium text-slate-400 sm:text-xs">
            <span class="hidden sm:inline">Enter 发送 · Shift+Enter 换行</span>
          </span>
          <button
            type="button"
            class="ml-auto flex h-8 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white shadow-md shadow-brand-500/30 transition-all hover:bg-brand-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="!isReady || loading"
            @click="onSubmit"
          >
            <svg
              class="ml-0.5 h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
              />
            </svg>
          </button>
        </div>
      </div>
      <p
        v-if="form.endpointMode === 'edits' && (!form.inputImages || form.inputImages.length === 0)"
        class="mt-2 text-center text-[11px] text-slate-400"
      >
        图生图模式需要先在左侧上传至少 1 张参考图
      </p>
    </div>
  </div>
</template>
