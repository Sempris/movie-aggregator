<script setup lang="ts">
/** TMDB keywords shown as theme tags, e.g. "Time travel". */
defineProps<{ keywords: string[] }>();
</script>

<template>
  <section class="flex flex-col gap-2" aria-labelledby="themes-heading" data-testid="themes">
    <h2 id="themes-heading" class="text-sm font-semibold text-ink-2">Themes</h2>
    <ul class="flex flex-wrap gap-2">
      <li
        v-for="keyword in keywords"
        :key="keyword"
        class="inline-block rounded-full border border-seam bg-strip px-3 py-1 text-xs font-semibold first-letter:uppercase"
      >
        {{ keyword }}
      </li>
    </ul>
  </section>
</template>
