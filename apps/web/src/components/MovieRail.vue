<script setup lang="ts">
import type { MovieSummaryDto } from '@ratemix/shared';
import { useResizeObserver } from '@vueuse/core';
import { nextTick, ref, useId, watch } from 'vue';
import { useReducedMotion } from '@/composables/useReducedMotion';
import MovieCard from './MovieCard.vue';

const props = defineProps<{
  title: string;
  movies: MovieSummaryDto[];
  status: 'loading' | 'ready' | 'error';
  error?: string | null;
}>();
defineEmits<{ retry: [] }>();

// Scroll positions can be fractional on scaled displays; treat this close to an edge as at the edge.
const EDGE_TOLERANCE_PX = 2;

const trackId = useId();
const track = ref<HTMLUListElement | null>(null);
const leftButton = ref<HTMLButtonElement | null>(null);
const rightButton = ref<HTMLButtonElement | null>(null);
const canScrollLeft = ref(false);
const canScrollRight = ref(false);
const reducedMotion = useReducedMotion();

// Centred on the posters: cards are w-36 (poster 216px tall), w-40 from sm (240px).
const arrowClass =
  'absolute top-[108px] z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-seam bg-strip/95 text-ink shadow-lg hover:bg-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:top-[120px]';

async function updateArrows() {
  const el = track.value;
  const focused = document.activeElement;
  const leftHadFocus = focused !== null && focused === leftButton.value;
  const rightHadFocus = focused !== null && focused === rightButton.value;

  canScrollLeft.value = !!el && el.scrollLeft > EDGE_TOLERANCE_PX;
  canScrollRight.value =
    !!el && el.scrollLeft + el.clientWidth < el.scrollWidth - EDGE_TOLERANCE_PX;

  // A focused arrow that disappears would drop keyboard focus to the page; hand it to the other one.
  if ((leftHadFocus && !canScrollLeft.value) || (rightHadFocus && !canScrollRight.value)) {
    await nextTick();
    (leftHadFocus ? rightButton : leftButton).value?.focus();
  }
}

function scrollPage(direction: -1 | 1) {
  const el = track.value;
  if (!el) return;
  // Most of a screen, so the edge card stays in view; scroll snapping then aligns the next card.
  el.scrollBy({
    left: direction * Math.max(el.clientWidth * 0.8, 160),
    behavior: reducedMotion.value ? 'auto' : 'smooth',
  });
}

useResizeObserver(track, () => void updateArrows());
watch(
  () => [props.movies, props.status],
  () => void updateArrows(),
  { flush: 'post', immediate: true },
);
</script>

<template>
  <section class="flex flex-col gap-4" :aria-label="title">
    <h2 class="display-condensed text-2xl">{{ title }}</h2>
    <p v-if="status === 'error'" class="text-sm text-alert">
      {{ error }}
      <button
        type="button"
        class="ml-2 font-semibold underline underline-offset-4"
        @click="$emit('retry')"
      >
        Try again
      </button>
    </p>
    <div v-else class="relative">
      <ul
        :id="trackId"
        ref="track"
        data-testid="rail-track"
        class="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 [&::-webkit-scrollbar]:hidden [&>li]:w-36 [&>li]:shrink-0 [&>li]:snap-start sm:[&>li]:w-40"
        @scroll.passive="updateArrows"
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
        :aria-label="`Scroll ${title} left`"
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
        :aria-label="`Scroll ${title} right`"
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
