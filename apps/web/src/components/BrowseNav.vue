<script setup lang="ts">
import { decadeLabel, decades } from '@ratemix/shared';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import BrowseStrip from '@/components/BrowseStrip.vue';
import type { BrowseItem } from '@/lib/browse';
import { genreList } from '@/lib/labels';
import { t } from '@/lib/i18n';

/** The header's genre and decade rows; each link opens a filtered list. */
const route = useRoute();

const genreItems = computed<BrowseItem[]>(() =>
  genreList().map((genre) => ({
    key: genre.slug,
    label: genre.name,
    to: { name: 'genre', params: { slug: genre.slug } },
    active: route.name === 'genre' && route.params['slug'] === genre.slug,
  })),
);

const decadeItems = computed<BrowseItem[]>(() =>
  decades().map((start) => ({
    key: String(start),
    label: t.browse.decadeShort(start),
    to: { name: 'decade', params: { decade: decadeLabel(start) } },
    active: route.name === 'decade' && route.params['decade'] === decadeLabel(start),
  })),
);
</script>

<template>
  <nav :aria-label="t.header.browse" class="border-t border-seam">
    <div class="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-2 sm:px-6">
      <BrowseStrip :label="t.header.genres" :items="genreItems" />
      <BrowseStrip :label="t.header.decades" :items="decadeItems" />
    </div>
  </nav>
</template>
