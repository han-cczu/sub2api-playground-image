import { reactive, watch } from 'vue'
import type { ApiConfig } from '@/types'

const STORAGE_KEY = 'sub2api-playground.apiConfig'

const defaults: ApiConfig = {
  baseUrl: 'http://localhost:8080',
  apiKey: '',
  defaultModel: 'gpt-image-2'
}

function load(): ApiConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...defaults }
    return { ...defaults, ...(JSON.parse(raw) as Partial<ApiConfig>) }
  } catch {
    return { ...defaults }
  }
}

const state = reactive<ApiConfig>(load())

watch(
  state,
  (value) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  },
  { deep: true }
)

export function useApiConfig() {
  return {
    config: state,
    isReady: () => state.baseUrl.trim() !== '' && state.apiKey.trim() !== '',
    reset() {
      Object.assign(state, defaults)
    }
  }
}
