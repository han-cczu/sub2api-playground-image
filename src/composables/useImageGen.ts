import { ref } from 'vue'
import type {
  ApiConfig,
  EndpointMode,
  GeneratedImage,
  GenerationParams,
  InputImage
} from '@/types'

export interface GenerateOptions {
  previousResponseId?: string | null
}

export interface GenerateResult {
  images: GeneratedImage[]
  raw: unknown
  responseId?: string
}

export function useImageGen() {
  const loading = ref(false)
  const error = ref<string | null>(null)
  const lastRaw = ref<unknown>(null)

  async function generate(
    params: GenerationParams,
    config: ApiConfig,
    options: GenerateOptions = {}
  ): Promise<GenerateResult> {
    loading.value = true
    error.value = null
    lastRaw.value = null
    try {
      const baseUrl = config.baseUrl.replace(/\/+$/, '')
      if (!baseUrl) throw new Error('Base URL 未配置')
      if (!config.apiKey.trim()) throw new Error('API Key 未配置')

      const { url, init } = await buildRequest(params, config, baseUrl, options)
      const res = await fetch(url, init)
      const text = await res.text()
      let raw: unknown
      try {
        raw = JSON.parse(text)
      } catch {
        raw = text
      }
      lastRaw.value = raw

      if (!res.ok) {
        throw new Error(extractErrorMessage(raw, res))
      }

      const images = extractImages(params.endpointMode, raw)
      if (images.length === 0) {
        throw new Error('响应解析不到图片。展开下方"开发调试"面板查看原始响应。')
      }
      const responseId =
        params.endpointMode === 'responses' && raw && typeof raw === 'object'
          ? typeof (raw as Record<string, unknown>).id === 'string'
            ? ((raw as Record<string, unknown>).id as string)
            : undefined
          : undefined
      return { images, raw, responseId }
    } catch (e) {
      const msg = (e as Error).message || 'unknown error'
      error.value = msg.includes('Failed to fetch')
        ? `网络/CORS 错误:${msg}。请确认 sub2api 后端在跑,且 CORS allowed_origins 包含 ${typeof window !== 'undefined' ? window.location.origin : 'this origin'}`
        : msg
      throw new Error(error.value)
    } finally {
      loading.value = false
    }
  }

  return { loading, error, lastRaw, generate }
}

function isDallE(model: string): boolean {
  return model.toLowerCase().startsWith('dall-e-')
}

async function buildRequest(
  params: GenerationParams,
  config: ApiConfig,
  baseUrl: string,
  options: GenerateOptions
): Promise<{ url: string; init: RequestInit }> {
  const auth = `Bearer ${config.apiKey}`

  if (params.endpointMode === 'images') {
    const body: Record<string, unknown> = {
      model: params.model,
      prompt: params.prompt,
      n: params.n,
      size: params.size
    }
    if (params.quality && params.quality !== 'auto') body.quality = params.quality
    if (params.background && params.background !== 'auto') body.background = params.background
    if (isDallE(params.model)) body.response_format = 'b64_json'
    return {
      url: `${baseUrl}/v1/images/generations`,
      init: {
        method: 'POST',
        headers: {
          Authorization: auth,
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(body)
      }
    }
  }

  if (params.endpointMode === 'edits') {
    const inputs = params.inputImages ?? []
    if (inputs.length === 0) throw new Error('图生图模式需要至少一张参考图')
    const fd = new FormData()
    const files = await Promise.all(inputs.map(dataUrlToFile))
    if (files.length === 1) {
      fd.append('image', files[0])
    } else {
      for (const f of files) fd.append('image[]', f)
    }
    fd.append('prompt', params.prompt)
    fd.append('model', params.model)
    fd.append('n', String(params.n))
    fd.append('size', params.size)
    if (params.quality && params.quality !== 'auto') fd.append('quality', params.quality)
    if (params.background && params.background !== 'auto') fd.append('background', params.background)
    if (isDallE(params.model)) fd.append('response_format', 'b64_json')
    return {
      url: `${baseUrl}/v1/images/edits`,
      init: {
        method: 'POST',
        headers: { Authorization: auth, Accept: 'application/json' },
        body: fd
      }
    }
  }

  if (params.endpointMode === 'responses') {
    // Responses API + image_generation tool. The model field here is the
    // THINKING model (e.g., gpt-5/gpt-4o), not gpt-image-2 itself; the image
    // generation is performed by the hosted tool. previous_response_id
    // chains turns to enable multi-turn editing of the same image.
    const tool: Record<string, unknown> = { type: 'image_generation' }
    if (params.size && params.size !== 'auto') tool.size = params.size
    if (params.quality && params.quality !== 'auto') tool.quality = params.quality
    if (params.background && params.background !== 'auto') tool.background = params.background
    const body: Record<string, unknown> = {
      model: params.model,
      input: params.prompt,
      tools: [tool]
    }
    if (options.previousResponseId) body.previous_response_id = options.previousResponseId
    return {
      url: `${baseUrl}/v1/responses`,
      init: {
        method: 'POST',
        headers: {
          Authorization: auth,
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(body)
      }
    }
  }

  // chat mode (multimodal)
  const content: Array<
    | { type: 'text'; text: string }
    | { type: 'image_url'; image_url: { url: string } }
  > = [{ type: 'text', text: buildChatHeader(params) }]
  for (const im of params.inputImages ?? []) {
    content.push({ type: 'image_url', image_url: { url: im.dataUrl } })
  }
  return {
    url: `${baseUrl}/v1/chat/completions`,
    init: {
      method: 'POST',
      headers: {
        Authorization: auth,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        model: params.model,
        messages: [{ role: 'user', content }]
      })
    }
  }
}

function buildChatHeader(params: GenerationParams): string {
  const sizeHint = params.size === 'auto' ? '' : `\n\n输出图像尺寸: ${params.size}`
  const countHint = params.n > 1 ? `,共 ${params.n} 张` : ''
  return `${params.prompt}${sizeHint}${countHint}`
}

function extractImages(mode: EndpointMode, raw: unknown): GeneratedImage[] {
  if (mode === 'images' || mode === 'edits') {
    const data = pickArray(raw, 'data')
    return data
      .map((d) => imageFromGenItem(d))
      .filter((v): v is GeneratedImage => v !== null)
  }
  if (mode === 'responses') {
    return extractFromResponses(raw)
  }
  // chat mode
  const content = pickPath(raw, ['choices', 0, 'message', 'content'])
  if (typeof content === 'string') return parseImagesFromText(content)
  if (Array.isArray(content)) {
    const out: GeneratedImage[] = []
    for (const part of content) {
      if (part && typeof part === 'object') {
        const p = part as Record<string, unknown>
        if (typeof p.text === 'string') out.push(...parseImagesFromText(p.text))
        const imageUrl = pickPath(p, ['image_url', 'url'])
        if (typeof imageUrl === 'string') out.push({ url: imageUrl })
      }
    }
    return out
  }
  return []
}

/**
 * /v1/responses returns:
 *   { id, output: [ { type: 'image_generation_call', result: '<b64>' }, { type: 'message', ... } ] }
 * The hosted image tool yields items with type === 'image_generation_call'
 * and a `result` field that is the b64-encoded PNG.
 */
function extractFromResponses(raw: unknown): GeneratedImage[] {
  const output = pickArray(raw, 'output')
  const out: GeneratedImage[] = []
  for (const item of output) {
    if (!item || typeof item !== 'object') continue
    const it = item as Record<string, unknown>
    if (it.type === 'image_generation_call' && typeof it.result === 'string' && it.result) {
      out.push({ url: `data:image/png;base64,${it.result}`, b64: it.result })
    }
    // also allow models that put images inside content[].image_url etc.
    if (Array.isArray(it.content)) {
      for (const part of it.content as unknown[]) {
        if (part && typeof part === 'object') {
          const p = part as Record<string, unknown>
          if (typeof p.text === 'string') out.push(...parseImagesFromText(p.text))
          const imageUrl = pickPath(p, ['image_url', 'url'])
          if (typeof imageUrl === 'string') out.push({ url: imageUrl })
          if (typeof p.b64_json === 'string' && p.b64_json) {
            out.push({ url: `data:image/png;base64,${p.b64_json}`, b64: p.b64_json })
          }
        }
      }
    }
  }
  return out
}

function imageFromGenItem(d: unknown): GeneratedImage | null {
  if (!d || typeof d !== 'object') return null
  const obj = d as Record<string, unknown>
  if (typeof obj.url === 'string' && obj.url) return { url: obj.url }
  if (typeof obj.b64_json === 'string' && obj.b64_json) {
    return { url: `data:image/png;base64,${obj.b64_json}`, b64: obj.b64_json }
  }
  return null
}

function parseImagesFromText(text: string): GeneratedImage[] {
  const images: GeneratedImage[] = []
  const seen = new Set<string>()
  const push = (url: string) => {
    if (!seen.has(url)) {
      seen.add(url)
      images.push({ url })
    }
  }
  const mdRe = /!\[[^\]]*\]\((https?:\/\/[^\s)]+|data:image\/[^\s)]+)\)/g
  let m: RegExpExecArray | null
  while ((m = mdRe.exec(text)) !== null) push(m[1])
  const dataRe = /data:image\/[a-zA-Z]+;base64,[A-Za-z0-9+/=]+/g
  while ((m = dataRe.exec(text)) !== null) push(m[0])
  if (images.length === 0) {
    const urlRe = /https?:\/\/[^\s)]+\.(?:png|jpe?g|webp|gif)(?:\?[^\s)]*)?/gi
    while ((m = urlRe.exec(text)) !== null) push(m[0])
  }
  return images
}

function extractErrorMessage(raw: unknown, res: Response): string {
  if (raw && typeof raw === 'object') {
    const r = raw as Record<string, unknown>
    const errObj = r.error as Record<string, unknown> | undefined
    if (errObj && typeof errObj.message === 'string') return `[${res.status}] ${errObj.message}`
    if (typeof r.message === 'string') return `[${res.status}] ${r.message}`
  }
  if (typeof raw === 'string' && raw.trim()) {
    return `[${res.status}] ${raw.slice(0, 300)}`
  }
  return `HTTP ${res.status} ${res.statusText}`
}

async function dataUrlToFile(input: InputImage): Promise<File> {
  const res = await fetch(input.dataUrl)
  const blob = await res.blob()
  const type = blob.type || 'image/png'
  const ext = type.split('/')[1] ?? 'png'
  const filename = input.name.includes('.') ? input.name : `${input.name}.${ext}`
  return new File([blob], filename, { type })
}

function pickArray(raw: unknown, key: string): unknown[] {
  if (raw && typeof raw === 'object') {
    const v = (raw as Record<string, unknown>)[key]
    if (Array.isArray(v)) return v
  }
  return []
}

function pickPath(raw: unknown, path: (string | number)[]): unknown {
  let cur: unknown = raw
  for (const k of path) {
    if (cur === null || cur === undefined) return undefined
    if (typeof k === 'number') {
      if (!Array.isArray(cur)) return undefined
      cur = cur[k]
    } else {
      if (typeof cur !== 'object') return undefined
      cur = (cur as Record<string, unknown>)[k]
    }
  }
  return cur
}
