import type { BrowseSort, MovieDiscoverDto } from '@ratemix/shared';
import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { describeError, trpc } from '@/lib/trpc';
import { useMovieCacheStore } from '@/stores/movieCache';

export interface DiscoverFilter {
  genre?: string;
  decade?: number;
  sort: BrowseSort;
}

/**
 * TMDB's catalog filtered by genre and/or decade, 20 titles a page. `loadMore` appends the next
 * page; a new filter starts again from page 1.
 */
export function useDiscover(filter: MaybeRefOrGetter<DiscoverFilter | null>) {
  const cache = useMovieCacheStore();
  const ids = ref<number[]>([]);
  const page = ref(0);
  const totalPages = ref(0);
  const totalResults = ref(0);
  const origin = ref<MovieDiscoverDto['origin']>('tmdb');
  const status = ref<'loading' | 'ready' | 'error'>('loading');
  const loadingMore = ref(false);
  const error = ref<string | null>(null);
  let latest = 0;

  async function fetchPage(next: number) {
    const current = toValue(filter);
    if (!current) return;
    const requestId = ++latest;
    if (next === 1) status.value = 'loading';
    else loadingMore.value = true;
    error.value = null;
    try {
      const response = await trpc.movies.discover.query({ ...current, page: next });
      if (requestId !== latest) return;
      cache.upsert(response.results);
      const fresh = response.results.map((movie) => movie.tmdbId);
      // TMDB can repeat a title across pages when votes change between requests.
      ids.value =
        next === 1 ? fresh : [...ids.value, ...fresh.filter((id) => !ids.value.includes(id))];
      page.value = next;
      totalPages.value = response.totalPages;
      totalResults.value = response.totalResults;
      origin.value = response.origin;
      status.value = 'ready';
    } catch (caught) {
      if (requestId !== latest) return;
      error.value = describeError(caught, 'This list could not be loaded.');
      if (next === 1) status.value = 'error';
    } finally {
      if (requestId === latest) loadingMore.value = false;
    }
  }

  watch(
    () => JSON.stringify(toValue(filter)),
    () => {
      ids.value = [];
      page.value = 0;
      void fetchPage(1);
    },
    { immediate: true },
  );

  const movies = computed(() => ids.value.flatMap((id) => cache.get(id) ?? []));
  const hasMore = computed(() => status.value === 'ready' && page.value < totalPages.value);

  return {
    movies,
    status,
    error,
    loadingMore,
    hasMore,
    totalResults,
    origin,
    reload: () => fetchPage(1),
    loadMore: () => fetchPage(page.value + 1),
  };
}
