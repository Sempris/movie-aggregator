<script setup lang="ts">
import { type BrowseSort, decadeLabel, findGenre, isDecade } from '@ratemix/shared';
import { useTitle } from '@vueuse/core';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import MovieCard from '@/components/MovieCard.vue';
import { type DiscoverFilter, useDiscover } from '@/composables/useDiscover';

/** A list of movies in one genre (/genres/horror) or decade (/decades/1980s). */
const props = defineProps<{ genre?: string; decade?: number }>();
const route = useRoute();
const router = useRouter();

const genre = computed(() => (props.genre ? findGenre(props.genre) : null));
const validDecade = computed(() =>
  props.decade !== undefined && isDecade(props.decade) ? props.decade : null,
);
const sort = computed<BrowseSort>(() => (route.query['sort'] === 'popular' ? 'popular' : 'top'));

const filter = computed<DiscoverFilter | null>(() => {
  if (genre.value) return { genre: genre.value.slug, sort: sort.value };
  if (validDecade.value !== null) return { decade: validDecade.value, sort: sort.value };
  return null;
});
const list = useDiscover(filter);

const heading = computed(() => {
  if (genre.value) return genre.value.name;
  if (validDecade.value !== null) return `The ${decadeLabel(validDecade.value)}`;
  return '';
});
useTitle(computed(() => (heading.value ? `${heading.value} · RateMix` : 'RateMix')));

const countText = computed(() => {
  const count = list.totalResults.value;
  return `${count.toLocaleString('en-US')} ${count === 1 ? 'title' : 'titles'}`;
});

const sorts: Array<{ id: BrowseSort; label: string }> = [
  { id: 'top', label: 'Top rated' },
  { id: 'popular', label: 'Most popular' },
];

function setSort(next: BrowseSort) {
  void router.replace({ query: next === 'top' ? {} : { sort: next } });
}
</script>

<template>
  <div class="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6">
    <div v-if="!filter" class="flex max-w-xl flex-col gap-3 py-12">
      <h1 class="display-condensed text-3xl">This list doesn't exist</h1>
      <p class="text-ink-2">Pick a genre or a decade from the rows at the top of the page.</p>
    </div>

    <template v-else>
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div class="flex flex-col gap-1">
          <h1
            class="display-condensed text-4xl leading-none sm:text-5xl"
            data-testid="browse-title"
          >
            {{ heading }}
          </h1>
          <p class="text-sm text-ink-2" role="status">
            <template v-if="list.status.value === 'ready'">
              {{ countText }} ·
              {{
                sort === 'top'
                  ? 'highest rated on TMDB first, among well-known titles'
                  : 'most popular on TMDB right now first'
              }}
            </template>
            <template v-else-if="list.status.value === 'loading'">Loading…</template>
          </p>
        </div>
        <div class="flex rounded-sm border border-seam bg-strip p-1" role="group" aria-label="Sort">
          <button
            v-for="option in sorts"
            :key="option.id"
            type="button"
            class="h-8 rounded-[3px] px-3 text-sm font-semibold"
            :class="sort === option.id ? 'bg-accent text-on-accent' : 'text-ink hover:bg-panel'"
            :aria-pressed="sort === option.id"
            @click="setSort(option.id)"
          >
            {{ option.label }}
          </button>
        </div>
      </div>

      <p
        v-if="list.origin.value === 'local' && list.status.value === 'ready'"
        class="text-sm text-ink-2"
      >
        The movie catalog can't be reached right now, so these are titles already in RateMix.
      </p>

      <p v-if="list.status.value === 'error'" class="text-sm text-alert">
        {{ list.error.value }}
        <button
          type="button"
          class="ml-2 font-semibold underline underline-offset-4"
          @click="list.reload"
        >
          Try again
        </button>
      </p>
      <ul
        v-else-if="list.status.value === 'loading'"
        class="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 lg:grid-cols-6"
        aria-hidden="true"
      >
        <li
          v-for="index in 12"
          :key="index"
          class="aspect-[2/3] animate-pulse rounded-sm bg-well"
        />
      </ul>
      <p v-else-if="list.movies.value.length === 0" class="text-ink-2">No titles found here yet.</p>
      <template v-else>
        <ul
          class="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 lg:grid-cols-6"
          data-testid="browse-grid"
        >
          <li v-for="movie in list.movies.value" :key="movie.tmdbId">
            <MovieCard :movie="movie" />
          </li>
        </ul>
        <p v-if="list.error.value" class="text-sm text-alert">{{ list.error.value }}</p>
        <button
          v-if="list.hasMore.value"
          type="button"
          class="self-center rounded-sm border border-seam bg-strip px-6 py-2 text-sm font-semibold hover:border-ink-2 disabled:opacity-60"
          :disabled="list.loadingMore.value"
          @click="list.loadMore"
        >
          {{ list.loadingMore.value ? 'Loading…' : 'Load more' }}
        </button>
      </template>
    </template>
  </div>
</template>
