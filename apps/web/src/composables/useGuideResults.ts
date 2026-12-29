import {
  GUIDE_ANY,
  type GuideAnswers,
  type GuideDropped,
  type GuideMovieDto,
  type MovieSummaryDto,
  computeCompositeScore,
} from '@ratemix/shared';
import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { usePendingPoll } from '@/composables/usePendingPoll';
import { describeError, trpc } from '@/lib/trpc';
import { useMovieCacheStore } from '@/stores/movieCache';
import { useSourcePreferencesStore } from '@/stores/sourcePreferences';
import { t } from '@/lib/i18n';

/** ~25 seconds; then the list is put in order with the scores that did arrive. */
const MAX_POLLS = 6;

export interface GuideResult extends Omit<GuideMovieDto, 'movie'> {
  movie: MovieSummaryDto;
}

/** Skipped questions are left out of the request; they don't narrow anything. */
function toInput(answers: GuideAnswers, page: number) {
  const { services, ...single } = answers;
  const given = Object.fromEntries(
    Object.entries(single).filter(([, value]) => value !== undefined && value !== GUIDE_ANY),
  ) as Omit<GuideAnswers, 'services'>;
  return { ...given, ...(services?.length ? { services } : {}), page };
}

/**
 * Movies for a finished set of answers (null while questions are open). Each page is put in order of
 * the visitor's own score. While sources are still being fetched the order stays put, so cards
 * don't jump around with every score that arrives.
 */
export function useGuideResults(answers: MaybeRefOrGetter<GuideAnswers | null>) {
  const cache = useMovieCacheStore();
  const preferences = useSourcePreferencesStore();
  const pages = ref<GuideMovieDto[][]>([]);
  const totalPages = ref(0);
  const totalResults = ref<number | null>(null);
  const dropped = ref<GuideDropped[]>([]);
  const status = ref<'loading' | 'ready' | 'error'>('loading');
  const loadingMore = ref(false);
  const error = ref<string | null>(null);
  let latest = 0;

  const current = (entry: GuideMovieDto) => cache.get(entry.movie.tmdbId) ?? entry.movie;
  const poll = usePendingPoll(
    () => pages.value.flat().some((entry) => current(entry).ratingsPending),
    refreshLoaded,
    MAX_POLLS,
  );

  async function refreshLoaded() {
    const given = toValue(answers);
    if (!given || status.value !== 'ready') return;
    const requestId = latest;
    try {
      for (let page = 1; page <= pages.value.length; page += 1) {
        const response = await trpc.movies.guide.query(toInput(given, page));
        if (requestId !== latest) return;
        cache.upsert(response.movies.map((entry) => entry.movie));
      }
    } catch {
      // A failed check isn't worth an error message; the next one may succeed.
    }
    if (requestId === latest) poll.schedule();
  }

  async function fetchPage(page: number) {
    const given = toValue(answers);
    if (!given) return;
    const requestId = ++latest;
    if (page === 1) status.value = 'loading';
    else loadingMore.value = true;
    error.value = null;
    try {
      const response = await trpc.movies.guide.query(toInput(given, page));
      if (requestId !== latest) return;
      cache.upsert(response.movies.map((entry) => entry.movie));
      const before = page === 1 ? [] : pages.value;
      // TMDB can repeat a title across pages when votes change between requests.
      const shown = new Set(before.flat().map((entry) => entry.movie.tmdbId));
      pages.value = [...before, response.movies.filter((entry) => !shown.has(entry.movie.tmdbId))];
      totalPages.value = response.totalPages;
      totalResults.value = response.totalResults;
      dropped.value = response.dropped;
      status.value = 'ready';
      poll.schedule();
    } catch (caught) {
      if (requestId !== latest) return;
      error.value = describeError(caught, t.guide.failed);
      if (page === 1) status.value = 'error';
    } finally {
      if (requestId === latest) loadingMore.value = false;
    }
  }

  watch(
    () => JSON.stringify(toValue(answers)),
    () => {
      latest += 1;
      poll.reset();
      pages.value = [];
      loadingMore.value = false;
      void fetchPage(1);
    },
    { immediate: true },
  );

  const results = computed<GuideResult[]>(() =>
    pages.value.flatMap((page) => {
      const entries = page.map((entry) => ({ ...entry, movie: current(entry) }));
      if (poll.polling.value && entries.some((entry) => entry.movie.ratingsPending)) return entries;
      const score = (entry: GuideResult) =>
        computeCompositeScore(entry.movie.ratings, preferences.resolved)?.score ?? -1;
      return entries
        .map((entry) => ({ entry, score: score(entry) }))
        .sort(
          (a, b) => Number(b.entry.matchesAll) - Number(a.entry.matchesAll) || b.score - a.score,
        )
        .map(({ entry }) => entry);
    }),
  );

  return {
    results,
    status,
    error,
    dropped,
    totalResults,
    loadingMore,
    /** Some scores are still on their way; the order settles once they're in. */
    settling: poll.polling,
    hasMore: computed(() => status.value === 'ready' && pages.value.length < totalPages.value),
    reload: () => fetchPage(1),
    loadMore: () => fetchPage(pages.value.length + 1),
  };
}
