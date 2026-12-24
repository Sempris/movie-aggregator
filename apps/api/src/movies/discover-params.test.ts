import { describe, expect, it } from 'vitest';
import { discoverParams } from './discover-params';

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
