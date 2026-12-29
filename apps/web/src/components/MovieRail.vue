<script setup lang="ts">
import type { MovieSummaryDto } from '@ratemix/shared';
import type { RouteLocationRaw } from 'vue-router';
import { useId, watch } from 'vue';
import { useScrollArrows } from '@/composables/useScrollArrows';
import MovieCard from './MovieCard.vue';
import { t } from '@/lib/i18n';

const props = defineProps<{
  title: string;
  movies: MovieSummaryDto[];
  status: 'loading' | 'ready' | 'error';
  error?: string | null;
  /** Optional "See all" link next to the heading. */
  moreTo?: RouteLocationRaw;
}>();
defineEmits<{ retry: [] }>();

const trackId = useId();
const { track, leftButton, rightButton, canScrollLeft, canScrollRight, update, scrollPage } =
  useScrollArrows();

// Centred on the posters: cards are w-36 (poster 216px tall), w-40 from sm (240px).
const arrowClass =
  'absolute top-[108px] z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-seam bg-strip/95 text-ink shadow-lg hover:bg-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:top-[120px]';

watch(
  () => [props.movies, props.status],
  () => void update(),
  { flush: 'post', immediate: true },
);
</script>

<template>
  <section class="flex flex-col gap-4" :aria-label="title">
    <div class="flex items-baseline justify-between gap-4">
      <h2 class="display-condensed text-2xl">{{ title }}</h2>
      <RouterLink
        v-if="moreTo"
        :to="moreTo"
        class="shrink-0 text-sm font-semibold underline underline-offset-4"
        data-testid="rail-more"
      >
        {{ t.home.seeAll }}<span class="sr-only"> {{ title }}</span>
      </RouterLink>
    </div>
    <p v-if="status === 'error'" class="text-sm text-alert">
      {{ error }}
      <button
        type="button"
        class="ml-2 font-semibold underline underline-offset-4"
        @click="$emit('retry')"
      >
        {{ t.common.tryAgain }}
      </button>
    </p>
    <div v-else class="relative">
      <ul
        :id="trackId"
        ref="track"
        data-testid="rail-track"
        class="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 [&::-webkit-scrollbar]:hidden [&>li]:w-36 [&>li]:shrink-0 [&>li]:snap-start sm:[&>li]:w-40"
        @scroll.passive="update"
      >
        <template v-if="status === 'loading'">
          <li v-for="index in 8" :key="index" aria-hidden="true">
            <div class="aspect-[2/3] animate-pulse rounded-sm bg-well" />
            <div class="mt-2 h-3 w-3/4 animate-pulse rounded-sm bg-well" />
          </li>
        </template>
        <li v-for="movie in movies" v-else :key="movie.tmdbId">
          <MovieCard :movie="movie" />
        </li>
      </ul>

      <button
        v-if="status === 'ready' && canScrollLeft"
        ref="leftButton"
        type="button"
        :class="[arrowClass, 'left-0 sm:-left-2']"
        :aria-controls="trackId"
        :aria-label="t.header.scrollLeft(title)"
        data-testid="rail-left"
        @click="scrollPage(-1)"
      >
        <svg viewBox="0 0 24 24" class="size-5" aria-hidden="true">
          <path
            d="m15 18-6-6 6-6"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
      <button
        v-if="status === 'ready' && canScrollRight"
        ref="rightButton"
        type="button"
        :class="[arrowClass, 'right-0 sm:-right-2']"
        :aria-controls="trackId"
        :aria-label="t.header.scrollRight(title)"
        data-testid="rail-right"
        @click="scrollPage(1)"
      >
        <svg viewBox="0 0 24 24" class="size-5" aria-hidden="true">
          <path
            d="m9 18 6-6-6-6"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
    </div>
  </section>
</template>
