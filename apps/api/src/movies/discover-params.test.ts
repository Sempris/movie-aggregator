import { describe, expect, it } from 'vitest';
import {
  PERSON_TOP_MIN_VOTES,
  discoverParams,
  lowerVoteTiers,
  personRoles,
  rankPersonMovies,
} from './discover-params';

const now = new Date('2026-12-24T12:00:00Z');

describe('discoverParams', () => {
  it('maps a genre to TMDB, top rated, released titles only', () => {
    expect(discoverParams({ genre: 'horror', sort: 'top', page: 1 }, now)).toEqual({
      genreId: 27,
      releasedAfter: undefined,
      releasedBefore: '2026-12-24',
      sort: 'top',
      minVotes: 1000,
      page: 1,
    });
    expect(discoverParams({ genre: 'documentary', sort: 'top', page: 1 }, now).minVotes).toBe(200);
  });

  it('bounds a decade by its years, and the current decade by today', () => {
    expect(discoverParams({ decade: 1950, sort: 'top', page: 2 }, now)).toMatchObject({
      genreId: undefined,
      releasedAfter: '1950-01-01',
      releasedBefore: '1959-12-31',
      minVotes: 300,
      page: 2,
    });
    expect(discoverParams({ decade: 2020, sort: 'top', page: 1 }, now)).toMatchObject({
      releasedAfter: '2020-01-01',
      releasedBefore: '2026-12-24',
      minVotes: 2000,
    });
    expect(discoverParams({ decade: 1910, sort: 'top', page: 1 }, now).minVotes).toBe(30);
  });

  it('halves the decade bar inside a genre and uses a low bar for most popular', () => {
    expect(
      discoverParams({ genre: 'western', decade: 1960, sort: 'top', page: 1 }, now).minVotes,
    ).toBe(150);
    expect(discoverParams({ genre: 'horror', sort: 'popular', page: 1 }, now).minVotes).toBe(50);
    expect(discoverParams({ decade: 1920, sort: 'popular', page: 1 }, now).minVotes).toBe(10);
  });
});

describe('lowerVoteTiers', () => {
  it('lowers the bar step by step for a top-rated genre and decade pair', () => {
    expect(lowerVoteTiers({ genre: 'western', decade: 1980, sort: 'top' }, 500)).toEqual([
      125, 31, 10,
    ]);
    expect(lowerVoteTiers({ genre: 'music', decade: 1910, sort: 'top' }, 15)).toEqual([10]);
  });

  it('keeps the bar for a single filter and for most popular', () => {
    expect(lowerVoteTiers({ genre: 'western', sort: 'top' }, 1000)).toEqual([]);
    expect(lowerVoteTiers({ decade: 1980, sort: 'top' }, 1000)).toEqual([]);
    expect(lowerVoteTiers({ genre: 'western', decade: 1980, sort: 'popular' }, 50)).toEqual([]);
  });
});

describe('themes and people', () => {
  it('filters a theme by its keyword with a lower top-rated bar', () => {
    expect(discoverParams({ keyword: 9715, sort: 'top', page: 1 }, now)).toMatchObject({
      keywordId: 9715,
      genreId: undefined,
      minVotes: 100,
      releasedBefore: '2026-12-24',
    });
  });

  it("ranks a person's released movies once each, leaving out thanks credits", () => {
    const movie = (id: number, extra: Record<string, unknown>) => ({
      id,
      release_date: '2000-01-01',
      vote_average: 7,
      vote_count: 100,
      popularity: 10,
      ...extra,
    });
    const credits = {
      cast: [
        movie(1, { vote_average: 8.8, popularity: 30 }),
        movie(2, { vote_average: 6.1, popularity: 90 }),
        movie(3, { release_date: '2027-05-01', vote_average: 9.9 }),
        movie(4, { vote_count: PERSON_TOP_MIN_VOTES - 1, vote_average: 9.5, popularity: 50 }),
        movie(5, { release_date: '' }),
      ],
      crew: [
        movie(1, { job: 'Producer' }),
        movie(6, { job: 'Special Thanks', vote_average: 9.0 }),
        movie(7, { job: 'Director', vote_average: 7.5 }),
      ],
    };
    // Top: by rating, too few votes (4) last; unreleased (3), undated (5) and thanks (6) left out.
    expect(rankPersonMovies(credits, 'top', now).map((m) => m.id)).toEqual([1, 7, 2, 4]);
    expect(rankPersonMovies(credits, 'popular', now).map((m) => m.id)).toEqual([2, 4, 1, 7]);
  });

  it('narrows a person to one kind of work, and counts each role once per movie', () => {
    const credit = (id: number, extra: Record<string, unknown>) => ({
      id,
      release_date: '2001-01-01',
      vote_average: 7,
      vote_count: 500,
      popularity: 1,
      ...extra,
    });
    // Like David Fincher: directed 10 and 11, appeared as himself in 12, did camera work on 13.
    const credits = {
      cast: [credit(12, { character: 'Self' })],
      crew: [
        credit(10, { department: 'Directing', job: 'Director', vote_average: 8.8 }),
        credit(10, { department: 'Production', job: 'Producer' }),
        credit(11, { department: 'Directing', job: 'Director', vote_average: 7.9 }),
        credit(13, { department: 'Camera', job: 'Assistant Camera', vote_average: 8.3 }),
        credit(14, { department: 'Crew', job: 'Thanks' }),
      ],
    };
    expect(rankPersonMovies(credits, 'top', now, 'directing').map((m) => m.id)).toEqual([10, 11]);
    expect(rankPersonMovies(credits, 'top', now, 'acting').map((m) => m.id)).toEqual([12]);
    expect(rankPersonMovies(credits, 'top', now, 'all').map((m) => m.id)).toEqual([10, 13, 11, 12]);
    expect(personRoles(credits, now)).toEqual([
      { slug: 'acting', label: 'Acting', count: 1 },
      { slug: 'directing', label: 'Directing', count: 2 },
      { slug: 'production', label: 'Production', count: 1 },
      { slug: 'camera', label: 'Camera', count: 1 },
    ]);
  });
});
