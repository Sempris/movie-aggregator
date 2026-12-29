<script setup lang="ts">
import { computed } from 'vue';
import { theme, toggleTheme } from '@/lib/theme';
import { t } from '@/lib/i18n';

const label = computed(() => (theme.value === 'night' ? t.header.dayMode : t.header.nightMode));
</script>

<template>
  <button
    type="button"
    class="flex size-10 items-center justify-center rounded-sm border border-seam bg-strip text-ink hover:border-ink-2"
    :aria-label="label"
    :title="label"
    data-testid="theme-toggle"
    @click="toggleTheme"
  >
    <!-- Shows where you'd go: a moon in day mode, a sun in night mode. -->
    <svg
      v-if="theme === 'night'"
      viewBox="0 0 24 24"
      class="size-5"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path
        d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
      />
    </svg>
    <svg
      v-else
      viewBox="0 0 24 24"
      class="size-5"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11Z" />
    </svg>
  </button>
</template>
