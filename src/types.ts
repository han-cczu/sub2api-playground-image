export type EndpointMode = 'images' | 'edits' | 'responses' | 'chat'

export interface InputImage {
  name: string
  dataUrl: string
}

export interface ApiConfig {
  baseUrl: string
  apiKey: string
  defaultModel: string
}

export interface GenerationParams {
  endpointMode: EndpointMode
  model: string
  prompt: string
  size: string
  quality: string
  background: string
  n: number
  inputImages?: InputImage[]
}

export interface GeneratedImage {
  url: string
  b64?: string
}

export interface HistoryEntry {
  id: number
  createdAt: number
  params: GenerationParams
  result?: { images: GeneratedImage[]; raw?: unknown }
  error?: string
}

export const DEFAULT_MODELS = [
  'gpt-image-2',
  'gpt-image-2-pro',
  'gpt-image-1.5',
  'gpt-image-1',
  'gpt-image-1-mini',
  'chatgpt-image-latest',
  'dall-e-3',
  'dall-e-2'
] as const

/**
 * Model IDs preferred when auto-selecting an image-capable model.
 * Order matters: earlier = higher priority.
 */
export const PREFERRED_IMAGE_MODELS: string[] = [
  'gpt-image-2',
  'gpt-image-2-pro',
  'gpt-image-1.5',
  'gpt-image-1',
  'gpt-image-1-mini',
  'chatgpt-image-latest',
  'dall-e-3',
  'dall-e-2'
]

export const ENDPOINT_MODES: { value: EndpointMode; label: string; hint: string }[] = [
  { value: 'images', label: '文生图 (images.generations)', hint: 'POST /v1/images/generations' },
  { value: 'edits', label: '图生图 (images.edits)', hint: 'POST /v1/images/edits' },
  { value: 'responses', label: '对话生图 (responses)', hint: 'POST /v1/responses · 多轮记忆' },
  { value: 'chat', label: '对话 (chat.completions)', hint: 'POST /v1/chat/completions · 兼容用,大多数模型不出图' }
]

/**
 * Size presets grouped for `<optgroup>` rendering in a real `<select>`.
 *
 * gpt-image-2 actually accepts any size where both edges are multiples of 16,
 * max edge ≤3840, aspect ≤3:1, and total pixels in [655_360, 8_294_400] — the
 * presets cover the popular combinations. A "自定义..." option lets the user
 * fall back to a free-text input for anything else.
 */
export const SIZE_GROUPS: {
  group: string
  sizes: { value: string; label: string }[]
}[] = [
  {
    group: '推荐',
    sizes: [
      { value: 'auto', label: 'auto · 由模型自动选' },
      { value: '1024x1024', label: '1024×1024 · 1:1(默认/最快)' }
    ]
  },
  {
    group: '1K · 快/便宜',
    sizes: [
      { value: '1536x1024', label: '1536×1024 · 3:2 横' },
      { value: '1024x1536', label: '1024×1536 · 2:3 竖' },
      { value: '1280x720', label: '1280×720 · 16:9 横' },
      { value: '720x1280', label: '720×1280 · 9:16 竖' },
      { value: '1280x960', label: '1280×960 · 4:3 横' },
      { value: '960x1280', label: '960×1280 · 3:4 竖' },
      { value: '1280x1280', label: '1280×1280 · 1:1 大方' }
    ]
  },
  {
    group: '2K · 推荐画质',
    sizes: [
      { value: '2048x2048', label: '2048×2048 · 1:1' },
      { value: '2048x1152', label: '2048×1152 · 16:9 横' },
      { value: '1152x2048', label: '1152×2048 · 9:16 竖' },
      { value: '2048x1360', label: '2048×1360 · 3:2 横' },
      { value: '1360x2048', label: '1360×2048 · 2:3 竖' },
      { value: '2048x1536', label: '2048×1536 · 4:3 横' },
      { value: '1536x2048', label: '1536×2048 · 3:4 竖' }
    ]
  },
  {
    group: '4K · 实验性,慢',
    sizes: [
      { value: '3840x2160', label: '3840×2160 · 16:9 横' },
      { value: '2160x3840', label: '2160×3840 · 9:16 竖' },
      { value: '2880x2880', label: '2880×2880 · 1:1' }
    ]
  },
  {
    group: 'DALL-E 专属',
    sizes: [
      { value: '1792x1024', label: '1792×1024 · 7:4 横 · DALL-E 3' },
      { value: '1024x1792', label: '1024×1792 · 4:7 竖 · DALL-E 3' },
      { value: '512x512', label: '512×512 · DALL-E 2' },
      { value: '256x256', label: '256×256 · DALL-E 2' }
    ]
  }
]

/** Marker value for the "自定义..." select option. */
export const CUSTOM_SIZE_OPTION = '__custom__'

/** All known preset values, used to detect whether a value is custom. */
export const KNOWN_SIZE_VALUES: readonly string[] = SIZE_GROUPS.flatMap((g) =>
  g.sizes.map((s) => s.value)
)

/**
 * `auto` for GPT image models, `standard`/`hd` for DALL-E 3,
 * `low/medium/high` for GPT image. Auto means "don't send the param".
 */
export const QUALITY_OPTIONS: { value: string; label: string }[] = [
  { value: 'auto', label: 'auto · 默认(不发送)' },
  { value: 'high', label: 'high · GPT image 高质量' },
  { value: 'medium', label: 'medium · GPT image 中' },
  { value: 'low', label: 'low · GPT image 低(快/省)' },
  { value: 'hd', label: 'hd · DALL-E 3 高清' },
  { value: 'standard', label: 'standard · DALL-E 3 标准' }
]

/**
 * Only valid for GPT image models. `auto` = not sent.
 */
export const BACKGROUND_OPTIONS: { value: string; label: string }[] = [
  { value: 'auto', label: 'auto · 默认(不发送)' },
  { value: 'transparent', label: 'transparent · 透明 PNG' },
  { value: 'opaque', label: 'opaque · 不透明' }
]
