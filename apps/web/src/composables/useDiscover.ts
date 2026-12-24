import type { BrowseSort, MovieDiscoverDto, PersonRoleFilter } from '@ratemix/shared';
import { computed, onScopeDispose, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { describeError, isTrpcError, trpc } from '@/lib/trpc';
import { useMovieCacheStore } from '@/stores/movieCache';

export interface DiscoverFilter {
  genre?: string;
  decade?: number;
  /** TMDB keyword ID (a theme). */
  keyword?: number;
  /** TMDB person ID. */
  person?: number;
  /** With `person`: a role slug ("directing") or "all"; omitted = their main department. */
  role?: PersonRoleFilter;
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
  /** TMDB doesn't know the theme or person in the filter. */
  const notFound = ref(false);
  const theme = ref<MovieDiscoverDto['theme']>(null);
  const person = ref<MovieDiscoverDto['person']>(null);
  let latest = 0;

  // While cards wait for sources to be fetched, check back every few seconds (like a movie page)
  // so their dots and scores fill in without a reload. Stops after about a minute.
  const POLL_INTERVAL_MS = 4000;
  const MAX_POLLS = 15;
  let pollTimer: ReturnType<typeof setTimeout> | undefined;
  let polls = 0;

  function schedulePoll() {
    clearTimeout(pollTimer);
    if (polls >= MAX_POLLS || !movies.value.some((movie) => movie.ratingsPending)) return;
    pollTimer = setTimeout(() => void refreshLoaded(), POLL_INTERVAL_MS);
  }

  /** Re-reads the pages already shown; the server answers them from its cache. */
  async function refreshLoaded() {
    const current = toValue(filter);
    if (!current || status.value !== 'ready') return;
    const requestId = latest;
    polls += 1;
    try {
      for (let loaded = 1; loaded <= page.value; loaded += 1) {
        const response = await trpc.movies.discover.query({ ...current, page: loaded });
        if (requestId !== latest) return;
        cache.upsert(response.results);
      }
    } catch {
      // A failed check isn't worth an error message; the next one may succeed.
    }
    if (requestId === latest) schedulePoll();
  }

  onScopeDispose(() => clearTimeout(pollTimer));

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
      theme.value = response.theme;
      person.value = response.person;
      status.value = 'ready';
      schedulePoll();
    } catch (caught) {
      if (requestId !== latest) return;
      error.value = describeError(caught, 'This list could not be loaded.');
      if (next === 1) {
        status.value = 'error';
        notFound.value = isTrpcError(caught) && caught.data?.code === 'NOT_FOUND';
      }
    } finally {
      if (requestId === latest) loadingMore.value = false;
    }
  }

  watch(
    () => JSON.stringify(toValue(filter)),
    () => {
      clearTimeout(pollTimer);
      polls = 0;
      notFound.value = false;
      theme.value = null;
      person.value = null;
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
    notFound,
    theme,
    person,
    reload: () => fetchPage(1),
    loadMore: () => fetchPage(page.value + 1),
  };
}
