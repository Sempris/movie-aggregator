<script setup lang="ts">
import { useTitle } from '@vueuse/core';
import { computed } from 'vue';
import type { LegalLanguage } from '@/lib/legal';

/** Shared frame of the legal pages: title, language switch and readable text. */
const props = defineProps<{ title: string; language: LegalLanguage }>();

const languages: Array<{ id: LegalLanguage; label: string }> = [
  { id: 'de', label: 'Deutsch' },
  { id: 'en', label: 'English' },
];
useTitle(computed(() => `${props.title} · RateMix`));
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
    <nav class="flex gap-4 text-sm" aria-label="Sprache / Language">
      <RouterLink
        v-for="entry in languages"
        :key="entry.id"
        :to="{ query: { lang: entry.id } }"
        replace
        :lang="entry.id"
        class="underline-offset-4"
        :class="language === entry.id ? 'font-semibold' : 'text-ink-2 underline'"
        :aria-current="language === entry.id ? 'true' : undefined"
        >{{ entry.label }}</RouterLink
      >
    </nav>
    <article :lang="language" class="legal-text" data-testid="legal-text">
      <h1 class="display-condensed text-4xl leading-none sm:text-5xl">{{ title }}</h1>
      <slot />
    </article>
  </div>
</template>

<style>
.legal-text {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  line-height: 1.6;
  overflow-wrap: break-word;
}
.legal-text h2 {
  margin-top: 1.25rem;
  font-size: var(--text-lg);
  font-weight: 700;
  line-height: 1.3;
}
.legal-text ul {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding-left: 1.25rem;
  list-style: disc;
}
.legal-text a,
.legal-text button {
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
