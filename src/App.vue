<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import AppHeader from '@/components/AppHeader.vue'
import SettingsCard from '@/components/SettingsCard.vue'
import ImageInputCard from '@/components/ImageInputCard.vue'
import Workspace from '@/components/Workspace.vue'
import DebugPanel from '@/components/DebugPanel.vue'
import { useApiConfig } from '@/composables/useApiConfig'
import { useImageGen } from '@/composables/useImageGen'
import { useHistory } from '@/composables/useHistory'
import { useModels } from '@/composables/useModels'
import type { GenerationParams, InputImage } from '@/types'

const { config, isReady } = useApiConfig()
const { loading, lastRaw, generate } = useImageGen()
const { entries, add, update, clear, init } = useHistory()
const { fetchModels } = useModels()

const form = reactive<GenerationParams>({
  endpointMode: 'images',
  model: config.defaultModel,
  prompt: '',
  size: '1024x1024',
  quality: 'auto',
  background: 'auto',
  n: 1,
  inputImages: []
})

const currentResponseId = ref<string | null>(null)
const contextActive = computed(
  () => form.endpointMode === 'responses' && currentResponseId.value !== null
)

// Switching away from responses mode invalidates the context. Switching INTO
// responses mode starts fresh (no previous_response_id).
watch(
  () => form.endpointMode,
  (mode, prev) => {
    if (mode !== prev) currentResponseId.value = null
  }
)

onMounted(() => {
  void init()
  if (isReady()) void fetchModels(config)
})

function setImages(value: InputImage[]) {
  form.inputImages = value
}

async function loadAsDataUrl(url: string): Promise<{ name: string; dataUrl: string }> {
  if (url.startsWith('data:')) {
    return { name: `prev-${Date.now()}.png`, dataUrl: url }
  }
  const res = await fetch(url)
  if (!res.ok) throw new Error(`无法下载图片: HTTP ${res.status}`)
  const blob = await res.blob()
  const dataUrl: string = await new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
  return { name: `prev-${Date.now()}.png`, dataUrl }
}

async function onContinueEdit(imageUrl: string) {
  try {
    const im = await loadAsDataUrl(imageUrl)
    form.endpointMode = 'edits'
    form.inputImages = [im]
    form.prompt = ''
  } catch (e) {
    alert(`载入图片失败: ${(e as Error).message}`)
  }
}

async function onSubmit() {
  const params: GenerationParams = JSON.parse(JSON.stringify(form))
  const id = await add({ createdAt: Date.now(), params })
  form.prompt = ''
  try {
    const result = await generate(params, config, {
      previousResponseId: currentResponseId.value
    })
    if (params.endpointMode === 'responses' && result.responseId) {
      currentResponseId.value = result.responseId
    }
    await update(id, { result: { images: result.images, raw: result.raw } })
  } catch (e) {
    await update(id, { error: (e as Error).message })
  }
}

function onClear() {
  void clear()
  currentResponseId.value = null
}
</script>

<template>
  <div class="relative min-h-screen overflow-x-hidden pb-12 font-sans">
    <div class="bg-pattern"></div>
    <div class="bg-gradient-blob"></div>

    <AppHeader />

    <main class="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div class="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-12">
        <div class="space-y-6 lg:col-span-4">
          <SettingsCard :config="config" :form="form" />
          <ImageInputCard
            v-if="form.endpointMode === 'edits'"
            :images="form.inputImages ?? []"
            @update:images="setImages"
          />
        </div>

        <div class="flex flex-col space-y-6 lg:col-span-8">
          <Workspace
            :entries="entries"
            :loading="loading"
            :form="form"
            :context-active="contextActive"
            @submit="onSubmit"
            @clear="onClear"
            @continue-edit="onContinueEdit"
          />
          <DebugPanel :raw="lastRaw" />
        </div>
      </div>
    </main>
  </div>
</template>
