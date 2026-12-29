<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { language, languageHref } from '@/lib/i18n';

/** Opens the same page in the other language. Labelled in that language, for those who need it. */
const route = useRoute();
const other =
  language === 'de'
    ? ({ id: 'en', short: 'EN', label: 'Switch to English' } as const)
    : ({ id: 'de', short: 'DE', label: 'Auf Deutsch umschalten' } as const);
const href = computed(() => languageHref(route.fullPath, other.id));
</script>

<template>
  <a
    :href="href"
    :lang="other.id"
    :hreflang="other.id"
    :aria-label="other.label"
    :title="other.label"
    class="flex size-10 shrink-0 items-center justify-center rounded-sm border border-seam bg-strip text-sm font-semibold hover:border-ink-2"
    data-testid="language-link"
    >{{ other.short }}</a
  >
</template>
