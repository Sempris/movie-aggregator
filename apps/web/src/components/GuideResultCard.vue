<script setup lang="ts">
import { computed } from 'vue';
import MovieCard from '@/components/MovieCard.vue';
import type { GuideResult } from '@/composables/useGuideResults';
import { shortRuntime } from '@/lib/guide';
import { t } from '@/lib/i18n';

/** A movie card plus why it's in the guide's list: its tags, length, age rating and platforms. */
const props = defineProps<{ result: GuideResult }>();

const facts = computed(() =>
  [
    props.result.runtimeMinutes ? shortRuntime(props.result.runtimeMinutes) : null,
    props.result.fsk ? `FSK ${props.result.fsk}` : null,
  ]
    .filter(Boolean)
    .join(' · '),
);
const tags = computed(() =>
  props.result.tags
    .slice(0, 3)
    .map((tag) => tag.name)
    .join(', '),
);
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <MovieCard :movie="result.movie" />
    <p v-if="facts" class="text-xs text-ink-2">{{ facts }}</p>
    <p v-if="tags" class="text-xs text-ink-2 first-letter:uppercase">{{ tags }}</p>
    <ul
      v-if="result.streamOn.length"
      class="mt-0.5 flex flex-wrap gap-1.5"
      :aria-label="t.guide.streamsOn"
    >
      <li v-for="offer in result.streamOn" :key="offer.providerId">
        <img
          v-if="offer.logoUrl"
          :src="offer.logoUrl"
          :alt="offer.name"
          :title="offer.name"
          width="28"
          height="28"
          loading="lazy"
          class="size-7 rounded-sm ring-1 ring-seam"
        />
        <span v-else class="text-xs font-semibold">{{ offer.name }}</span>
      </li>
    </ul>
  </div>
</template>
