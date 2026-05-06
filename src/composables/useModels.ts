import { ref } from 'vue'
import type { ApiConfig } from '@/types'

export interface ModelInfo {
  id: string
}

const models = ref<ModelInfo[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const lastFetchedAt = ref<number | null>(null)

export function useModels() {
  async function fetchModels(config: ApiConfig): Promise<void> {
    const baseUrl = config.baseUrl.trim()
    const apiKey = config.apiKey.trim()
    if (!baseUrl || !apiKey) {
      error.value = '请先在 Base URL 和 API Key 填好后再刷新'
      return
    }
    loading.value = true
    error.value = null
    try {
      const url = `${baseUrl.replace(/\/+$/, '')}/v1/models`
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json'
        }
      })
      if (!res.ok) {
        let detail = `${res.status} ${res.statusText}`
        try {
          const body = await res.text()
          if (body) detail += ` · ${body.slice(0, 200)}`
        } catch {
          /* ignore */
        }
        throw new Error(detail)
      }
      const json = (await res.json()) as { data?: { id?: string }[] }
      const list = Array.isArray(json.data) ? json.data : []
      const cleaned = list
        .map((m) => ({ id: String(m.id ?? '').trim() }))
        .filter((m) => m.id.length > 0)
        .sort((a, b) => a.id.localeCompare(b.id))
      models.value = cleaned
      lastFetchedAt.value = Date.now()
    } catch (e) {
      const msg = (e as Error).message || 'unknown error'
      error.value = msg.includes('Failed to fetch')
        ? '网络/CORS 错误。请检查 sub2api 后端是否在跑,以及 CORS allowed_origins 是否包含 ' +
          (typeof window !== 'undefined' ? window.location.origin : 'this origin')
        : msg
    } finally {
      loading.value = false
    }
  }

  return { models, loading, error, lastFetchedAt, fetchModels }
}
