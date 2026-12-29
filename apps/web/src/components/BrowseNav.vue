<script setup lang="ts">
import { decadeLabel, decades } from '@ratemix/shared';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import BrowseStrip from '@/components/BrowseStrip.vue';
import { browseItems } from '@/lib/browse';
import { genreList } from '@/lib/labels';
import { t } from '@/lib/i18n';

/** The header's genre and decade rows. One choice from each can be combined into one list. */
const route = useRoute();

const genreItems = computed(() =>
  browseItems(
    'genre',
    genreList().map((genre) => ({ value: genre.slug, label: genre.name })),
    route,
  ),
);

const decadeItems = computed(() =>
  browseItems(
    'decade',
    decades().map((start) => ({ value: decadeLabel(start), label: t.browse.decadeShort(start) })),
    route,
  ),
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
