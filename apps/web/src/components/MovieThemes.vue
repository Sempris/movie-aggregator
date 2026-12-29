<script setup lang="ts">
import { type ThemeDto, slugify } from '@ratemix/shared';
import { t } from '@/lib/i18n';

/** TMDB keywords as theme tags; each opens the list of movies with that theme. */
defineProps<{ themes: ThemeDto[] }>();
</script>

<template>
  <section class="flex flex-col gap-2" aria-labelledby="themes-heading" data-testid="themes">
    <h2 id="themes-heading" class="text-sm font-semibold text-ink-2">{{ t.movie.themes }}</h2>
    <ul class="flex flex-wrap gap-2">
      <li v-for="theme in themes" :key="theme.tmdbId">
        <RouterLink
          :to="{ name: 'theme', params: { id: theme.tmdbId, slug: slugify(theme.name) } }"
          class="inline-block rounded-full border border-seam bg-strip px-3 py-1 text-xs font-semibold first-letter:uppercase hover:border-ink-2"
        >
          {{ theme.name }}
        </RouterLink>
      </li>
    </ul>
  </section>
</template>
