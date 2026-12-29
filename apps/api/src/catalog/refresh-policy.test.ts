import { describe, expect, it } from 'vitest';
import type { CachedMovie } from './cached-movie';
import {
  planFetchOrder,
  providersNeedingFetch,
  refreshTier,
  selectDueForRefresh,
} from './refresh-policy';

const now = new Date('2026-09-10T12:00:00Z');
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000);
const intervals = { hotHours: 6, recentHours: 12, stableHours: 24 };

describe('refresh tiers', () => {
  it('classifies titles by list membership and release age', () => {
    expect(refreshTier({ listed: true, releaseDate: new Date('1990-01-01') }, now)).toBe('hot');
    expect(refreshTier({ listed: false, releaseDate: new Date('2026-08-20') }, now)).toBe('hot');
    expect(refreshTier({ listed: false, releaseDate: new Date('2026-01-01') }, now)).toBe('recent');
    expect(refreshTier({ listed: false, releaseDate: new Date('2001-01-01') }, now)).toBe('stable');
    expect(refreshTier({ listed: false, releaseDate: null }, now)).toBe('stable');
  });

  it('selects only candidates whose tier interval has elapsed', () => {
    const due = selectDueForRefresh(
      [
        { id: 'never', listed: false, releaseDate: null, lastAttemptAt: null },
        { id: 'hot-due', listed: true, releaseDate: null, lastAttemptAt: hoursAgo(7) },
        {
          id: 'stable-not-due',
          listed: false,
          releaseDate: new Date('2000-01-01'),
          lastAttemptAt: hoursAgo(7),
        },
        {
          id: 'stable-due',
          listed: false,
          releaseDate: new Date('2000-01-01'),
          lastAttemptAt: hoursAgo(25),
        },
      ],
      intervals,
      now,
    );
    expect(due.map((c) => c.id)).toEqual(['never', 'hot-due', 'stable-due']);
  });
});

describe('on-demand fetch decisions', () => {
  const base: Pick<CachedMovie, 'imdbId' | 'detailsFetchedAt' | 'syncs'> = {
    imdbId: null,
    detailsFetchedAt: null,
    syncs: [],
  };

  it('requests every configured provider for a brand-new title, TMDB first', () => {
    const needed = providersNeedingFetch(base, ['tmdb', 'omdb', 'trakt'], now);
    expect(needed).toEqual(['tmdb', 'omdb', 'trakt']);
    expect(planFetchOrder(needed, null)).toEqual({
      immediate: ['tmdb'],
      followUps: ['omdb', 'trakt'],
    });
    expect(planFetchOrder(['omdb', 'trakt'], 'tt1')).toEqual({
      immediate: ['omdb', 'trakt'],
      followUps: [],
    });
  });

  it('leaves fresh, queued and fetched providers alone', () => {
    const movie = {
      imdbId: 'tt1',
      detailsFetchedAt: hoursAgo(1).toISOString(),
      credits: { directors: [], writers: [], music: [], cinematography: [], cast: [] },
      themes: [],
      germany: { fsk: null, link: null, stream: [], free: [], rentOrBuy: [] },
      germanFetchedAt: hoursAgo(1).toISOString(),
      syncs: [
        {
          provider: 'tmdb' as const,
          status: 'ok' as const,
          queuedAt: null,
          lastAttemptAt: hoursAgo(1).toISOString(),
          lastSuccessAt: null,
          lastError: null,
        },
        {
          provider: 'omdb' as const,
          status: 'queued' as const,
          queuedAt: new Date(now.getTime() - 60_000).toISOString(),
          lastAttemptAt: null,
          lastSuccessAt: null,
          lastError: null,
        },
        {
          provider: 'trakt' as const,
          status: 'not_found' as const,
          queuedAt: null,
          lastAttemptAt: hoursAgo(1).toISOString(),
          lastSuccessAt: null,
          lastError: null,
        },
      ],
    };
    expect(providersNeedingFetch(movie, ['tmdb', 'omdb', 'trakt'], now)).toEqual([]);
  });

  it('retries lost jobs, old errors, and skips that TMDB has since unblocked', () => {
    const movie = {
      imdbId: 'tt1',
      detailsFetchedAt: hoursAgo(0.1).toISOString(),
      syncs: [
        {
          provider: 'tmdb' as const,
          status: 'queued' as const,
          queuedAt: hoursAgo(1).toISOString(),
          lastAttemptAt: null,
          lastSuccessAt: null,
          lastError: null,
        },
        {
          provider: 'omdb' as const,
          status: 'skipped' as const,
          queuedAt: null,
          lastAttemptAt: hoursAgo(0.2).toISOString(),
          lastSuccessAt: null,
          lastError: 'No IMDb ID',
        },
        {
          provider: 'trakt' as const,
          status: 'error' as const,
          queuedAt: null,
          lastAttemptAt: hoursAgo(1).toISOString(),
          lastSuccessAt: null,
          lastError: 'boom',
        },
      ],
    };
    expect(providersNeedingFetch(movie, ['tmdb', 'omdb', 'trakt'], now)).toEqual([
      'tmdb',
      'omdb',
      'trakt',
    ]);
  });
});

describe('credits backfill', () => {
  const noOffers = { fsk: null, link: null, stream: [], free: [], rentOrBuy: [] };
  const tmdbOk = (lastAttemptAt: Date) => ({
    provider: 'tmdb' as const,
    status: 'ok' as const,
    queuedAt: null,
    lastAttemptAt: lastAttemptAt.toISOString(),
    lastSuccessAt: lastAttemptAt.toISOString(),
    lastError: null,
  });
  const movie = (
    credits: CachedMovie['credits'],
    lastAttemptAt: Date,
    status = 'ok',
    themes: CachedMovie['themes'] = [],
    germany: CachedMovie['germany'] = noOffers,
    germanFetchedAt: string | null = hoursAgo(48).toISOString(),
  ) => ({
    imdbId: 'tt0137523',
    detailsFetchedAt: hoursAgo(48).toISOString(),
    credits,
    themes,
    germany,
    germanFetchedAt,
    syncs: [{ ...tmdbOk(lastAttemptAt), status } as CachedMovie['syncs'][number]],
  });
  const empty = { directors: [], writers: [], music: [], cinematography: [], cast: [] };

  it('refetches TMDB details once for titles stored before credits existed', () => {
    expect(providersNeedingFetch(movie(undefined, hoursAgo(48)), ['tmdb'], now)).toEqual(['tmdb']);
    expect(providersNeedingFetch(movie(null, hoursAgo(48)), ['tmdb'], now)).toEqual(['tmdb']);
    // Credits stored, but themes from before they kept their IDs.
    expect(providersNeedingFetch(movie(empty, hoursAgo(48), 'ok', null), ['tmdb'], now)).toEqual([
      'tmdb',
    ]);
    // Credits and themes stored, but not yet the FSK rating and German offers.
    expect(
      providersNeedingFetch(movie(empty, hoursAgo(48), 'ok', [], null), ['tmdb'], now),
    ).toEqual(['tmdb']);
    // Everything stored, but only in English.
    expect(
      providersNeedingFetch(movie(empty, hoursAgo(48), 'ok', [], noOffers, null), ['tmdb'], now),
    ).toEqual(['tmdb']);
  });

  it('not when credits are stored (even empty), tried in the last hour, or TMDB lacks the title', () => {
    expect(providersNeedingFetch(movie(empty, hoursAgo(48)), ['tmdb'], now)).toEqual([]);
    expect(
      providersNeedingFetch(movie(undefined, new Date(now.getTime() - 10 * 60_000)), ['tmdb'], now),
    ).toEqual([]);
    expect(
      providersNeedingFetch(movie(undefined, hoursAgo(48), 'not_found'), ['tmdb'], now),
    ).toEqual([]);
  });
});

describe('awards backfill', () => {
  const movie = (awards: string | null | undefined, lastAttemptAt = hoursAgo(2)) => ({
    imdbId: 'tt1375666',
    detailsFetchedAt: hoursAgo(48).toISOString(),
    awards,
    syncs: [
      {
        provider: 'omdb' as const,
        status: 'ok' as const,
        queuedAt: null,
        lastAttemptAt: lastAttemptAt.toISOString(),
        lastSuccessAt: lastAttemptAt.toISOString(),
        lastError: null,
      },
    ],
  });

  it('asks OMDb again when a title rated before awards were stored is opened', () => {
    expect(providersNeedingFetch(movie(null), ['omdb'], now, true)).toEqual(['omdb']);
    expect(providersNeedingFetch(movie(undefined), ['omdb'], now, true)).toEqual(['omdb']);
  });

  it('not for lists, known awards, titles without any, or right after a fetch', () => {
    expect(providersNeedingFetch(movie(null), ['omdb'], now)).toEqual([]);
    expect(providersNeedingFetch(movie('Won 4 Oscars.'), ['omdb'], now, true)).toEqual([]);
    expect(providersNeedingFetch(movie(''), ['omdb'], now, true)).toEqual([]);
    const justNow = new Date(now.getTime() - 60_000);
    expect(providersNeedingFetch(movie(null, justNow), ['omdb'], now, true)).toEqual([]);
  });
});
