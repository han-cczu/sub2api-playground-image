<script setup lang="ts">
import { computed, watch } from 'vue'
import type { ApiConfig, GenerationParams } from '@/types'
import {
  BACKGROUND_OPTIONS,
  CUSTOM_SIZE_OPTION,
  DEFAULT_MODELS,
  ENDPOINT_MODES,
  KNOWN_SIZE_VALUES,
  PREFERRED_IMAGE_MODELS,
  QUALITY_OPTIONS,
  SIZE_GROUPS
} from '@/types'
import { useModels } from '@/composables/useModels'

const props = defineProps<{
  config: ApiConfig
  form: GenerationParams
}>()

const { models, loading: modelsLoading, error: modelsError, lastFetchedAt, fetchModels } = useModels()

const endpointHint = computed(
  () => ENDPOINT_MODES.find((m) => m.value === props.form.endpointMode)?.hint ?? ''
)

const modelOptions = computed<string[]>(() => {
  if (models.value.length > 0) return models.value.map((m) => m.id)
  return [...DEFAULT_MODELS]
})

const lastFetchedLabel = computed(() => {
  if (!lastFetchedAt.value) return ''
  const d = new Date(lastFetchedAt.value)
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
})

// --- Size: select with optgroup + a "custom" escape hatch ---
// `sizeSelect` is what the <select> shows. If the actual form.size matches
// one of the known presets, sizeSelect mirrors it. Otherwise sizeSelect ===
// CUSTOM_SIZE_OPTION and a free-text input below shows form.size.
const isCustomSize = computed(() => !KNOWN_SIZE_VALUES.includes(props.form.size))
const sizeSelect = computed<string>({
  get() {
    return isCustomSize.value ? CUSTOM_SIZE_OPTION : props.form.size
  },
  set(next: string) {
    if (next === CUSTOM_SIZE_OPTION) {
      // Switch to custom mode, but keep the current value editable below.
      // If the current value happens to be a known preset, seed with empty
      // so user knows they're now in free-text mode.
      if (!isCustomSize.value) props.form.size = ''
      return
    }
    props.form.size = next
  }
})

// Sync form.model to a sane value once models are fetched.
// If user's current pick is in the list, keep it. Otherwise pick the best
// image-capable model (preferred order), falling back to first alphabetical.
watch(models, (next) => {
  if (next.length === 0) return
  if (next.some((m) => m.id === props.form.model)) return
  for (const pref of PREFERRED_IMAGE_MODELS) {
    if (next.some((m) => m.id === pref)) {
      props.form.model = pref
      return
    }
  }
  props.form.model = next[0].id
})

async function refresh() {
  await fetchModels(props.config)
}
</script>

<template>
  <div class="card p-5 sm:p-6">
    <div class="mb-6 flex items-center justify-between">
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
            d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
          />
          <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        接口配置
      </h2>
      <span class="text-[10px] font-medium uppercase tracking-wider text-slate-400">
        自动保存
      </span>
    </div>

    <div class="space-y-4">
      <div>
        <label class="field-label" for="cfg-baseurl">Base URL</label>
        <div class="input-shell">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
            />
          </svg>
          <input
            id="cfg-baseurl"
            v-model="config.baseUrl"
            type="text"
            class="input-bare"
            placeholder="https://..."
            spellcheck="false"
          />
        </div>
      </div>

      <div>
        <label class="field-label" for="cfg-key">API Key</label>
        <div class="input-shell">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
            />
          </svg>
          <input
            id="cfg-key"
            v-model="config.apiKey"
            type="password"
            class="input-bare font-mono tracking-wider"
            placeholder="sk-..."
            autocomplete="off"
            spellcheck="false"
          />
        </div>
      </div>

      <div>
        <div class="mb-1.5 flex items-center justify-between">
          <label class="field-label !mb-0" for="cfg-model">Model</label>
          <button
            type="button"
            class="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-brand-600 transition-colors hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="modelsLoading"
            @click="refresh"
          >
            <svg
              class="h-3 w-3"
              :class="{ 'animate-spin': modelsLoading }"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            {{ modelsLoading ? '加载中…' : models.length > 0 ? `${models.length} 个 · 刷新` : '从 API 拉取' }}
          </button>
        </div>
        <div class="input-shell">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"
            />
          </svg>
          <select id="cfg-model" v-model="form.model" class="input-bare cursor-pointer font-mono">
            <option v-for="m in modelOptions" :key="m" :value="m">{{ m }}</option>
            <option
              v-if="!modelOptions.includes(form.model) && form.model"
              :value="form.model"
            >
              {{ form.model }} (未在列表中)
            </option>
          </select>
        </div>
        <p v-if="modelsError" class="mt-1 pl-1 text-[11px] text-rose-500">{{ modelsError }}</p>
        <p
          v-else-if="lastFetchedLabel && models.length > 0"
          class="mt-1 pl-1 font-mono text-[11px] text-slate-400"
        >
          已加载 {{ models.length }} 个模型 · {{ lastFetchedLabel }}
        </p>
        <p v-else class="mt-1 pl-1 font-mono text-[11px] text-slate-400">
          下方为默认列表;填好 key 后点"从 API 拉取"获取真实可用模型
        </p>
        <p
          v-if="form.endpointMode === 'responses'"
          class="mt-1 rounded-md bg-amber-50 px-2 py-1 pl-2 text-[11px] text-amber-800"
        >
          ⚠️ Responses 模式下这里应选 <code class="font-mono">gpt-5</code> /
          <code class="font-mono">gpt-4o</code> 等<strong>思考(文本)模型</strong>,出图由
          image_generation 工具完成
        </p>
      </div>

      <div>
        <label class="field-label" for="cfg-mode">Endpoint 模式</label>
        <div class="input-shell">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
          <select id="cfg-mode" v-model="form.endpointMode" class="input-bare cursor-pointer">
            <option v-for="m in ENDPOINT_MODES" :key="m.value" :value="m.value">
              {{ m.label }}
            </option>
          </select>
        </div>
        <p class="mt-1 pl-1 font-mono text-[11px] text-slate-400">{{ endpointHint }}</p>
      </div>

      <div>
        <label class="field-label" for="cfg-size">Size</label>
        <div class="input-shell">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
            />
          </svg>
          <select id="cfg-size" v-model="sizeSelect" class="input-bare cursor-pointer font-mono">
            <optgroup v-for="g in SIZE_GROUPS" :key="g.group" :label="g.group">
              <option v-for="s in g.sizes" :key="s.value" :value="s.value">{{ s.label }}</option>
            </optgroup>
            <option :value="CUSTOM_SIZE_OPTION">自定义...</option>
          </select>
        </div>

        <div v-if="isCustomSize" class="mt-2">
          <div class="input-shell">
            <span class="ml-3 mr-1 text-[11px] font-mono text-slate-400">自定义</span>
            <input
              v-model="form.size"
              type="text"
              class="input-bare font-mono"
              placeholder="例如 1280x1280"
              spellcheck="false"
            />
          </div>
        </div>

        <p class="mt-1 pl-1 text-[11px] text-slate-400">
          gpt-image-2 支持 1K/2K/4K 多种比例;两边须是 16 倍数,长短比 ≤ 3:1。
        </p>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="field-label" for="cfg-quality">Quality</label>
          <div class="input-shell">
            <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
            </svg>
            <select id="cfg-quality" v-model="form.quality" class="input-bare cursor-pointer">
              <option v-for="q in QUALITY_OPTIONS" :key="q.value" :value="q.value">{{ q.label }}</option>
            </select>
          </div>
        </div>
        <div>
          <label class="field-label" for="cfg-n">N (1-10)</label>
          <div class="input-shell">
            <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
              />
            </svg>
            <input
              id="cfg-n"
              v-model.number="form.n"
              type="number"
              min="1"
              max="10"
              class="input-bare font-mono"
            />
          </div>
        </div>
      </div>

      <div>
        <label class="field-label" for="cfg-bg">Background</label>
        <div class="input-shell">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <select id="cfg-bg" v-model="form.background" class="input-bare cursor-pointer">
            <option v-for="b in BACKGROUND_OPTIONS" :key="b.value" :value="b.value">{{ b.label }}</option>
          </select>
        </div>
        <p class="mt-1 pl-1 font-mono text-[11px] text-slate-400">
          仅 GPT image 模型支持 transparent / opaque
        </p>
      </div>
    </div>
  </div>
</template>
