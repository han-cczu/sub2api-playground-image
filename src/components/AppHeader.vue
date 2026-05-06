<script setup lang="ts">
defineProps<{
  brandName?: string
}>()
</script>

<template>
  <header
    class="sticky top-0 z-50 border-b border-slate-200/80 bg-white/80 shadow-sm backdrop-blur-xl"
  >
    <div class="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
      <div class="flex items-center gap-3">
        <div
          class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-md shadow-brand-500/25 ring-1 ring-slate-200"
        >
          <svg
            class="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </div>
        <div class="leading-tight">
          <h1 class="text-base font-semibold tracking-tight text-slate-800">
            {{ brandName ?? '图像生成' }}
          </h1>
          <p class="text-[11px] text-slate-400">sub2api · playground</p>
        </div>
      </div>
      <div class="text-[11px] font-mono text-slate-400">v0.1</div>
    </div>
  </header>
</template>
