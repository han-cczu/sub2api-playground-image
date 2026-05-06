<script setup lang="ts">
defineProps<{
  raw: unknown
}>()

function pretty(v: unknown): string {
  if (v === null || v === undefined) return '(尚未请求)'
  try {
    return JSON.stringify(v, null, 2)
  } catch {
    return String(v)
  }
}
</script>

<template>
  <details class="card group overflow-hidden">
    <summary
      class="flex cursor-pointer select-none items-center gap-2 px-5 py-3.5 text-xs font-bold uppercase tracking-wide text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-700"
    >
      <svg
        class="h-4 w-4 flex-shrink-0 text-slate-400 transition-transform group-open:rotate-90"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        stroke-width="2"
      >
        <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
      </svg>
      开发调试 · 最后一次请求原始响应
    </summary>
    <div class="border-t border-slate-200 bg-slate-50 p-4">
      <pre
        class="max-h-64 overflow-y-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-slate-600 sm:text-[11.5px]"
        >{{ pretty(raw) }}</pre>
    </div>
  </details>
</template>
