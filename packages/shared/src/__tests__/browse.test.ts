import { describe, expect, it } from 'vitest';
import {
  GENRES,
  decadeLabel,
  decadeTopMinVotes,
  decades,
  discoverMoviesInput,
  findGenre,
  isDecade,
  slugify,
} from '../browse';

describe('browse definitions', () => {
  it('lists decades from the 1910s to the current one', () => {
    const list = decades(new Date('2026-12-24T00:00:00Z'));
    expect(list[0]).toBe(1910);
    expect(list.at(-1)).toBe(2020);
    expect(list).toHaveLength(12);
    expect(decades(new Date('2030-01-01T00:00:00Z')).at(-1)).toBe(2030);
    expect(decadeLabel(1980)).toBe('1980s');
  });

  it('accepts only real decades', () => {
    const now = new Date('2026-06-01T00:00:00Z');
    expect(isDecade(1980, now)).toBe(true);
    expect(isDecade(1985, now)).toBe(false);
    expect(isDecade(1900, now)).toBe(false);
    expect(isDecade(2030, now)).toBe(false);
  });

  it('has unique slugs and finds genres by slug', () => {
    expect(new Set(GENRES.map((genre) => genre.slug)).size).toBe(GENRES.length);
    expect(findGenre('science-fiction')?.tmdbId).toBe(878);
    expect(findGenre('tv-movie')).toBeNull();
    expect(findGenre(undefined)).toBeNull();
  });

  it('raises the top-rated vote bar for newer decades', () => {
    expect(decadeTopMinVotes(1910)).toBeLessThan(decadeTopMinVotes(1950));
    expect(decadeTopMinVotes(1950)).toBeLessThan(decadeTopMinVotes(1990));
    expect(decadeTopMinVotes(1990)).toBeLessThan(decadeTopMinVotes(2010));
  });

  it('validates browse input and defaults to top rated, page 1', () => {
    expect(discoverMoviesInput.parse({ genre: 'horror' })).toEqual({
      genre: 'horror',
      sort: 'top',
      page: 1,
    });
    expect(discoverMoviesInput.safeParse({ genre: 'nope' }).success).toBe(false);
    expect(discoverMoviesInput.safeParse({ decade: 1985 }).success).toBe(false);
    expect(discoverMoviesInput.safeParse({ decade: 1980, sort: 'popular', page: 2 }).success).toBe(
      true,
    );
    expect(discoverMoviesInput.safeParse({ page: 51 }).success).toBe(false);
  });
});

describe('slugify', () => {
  it('makes readable URL segments', () => {
    expect(slugify('Brad Pitt')).toBe('brad-pitt');
    expect(slugify('Penélope Cruz')).toBe('penelope-cruz');
    expect(slugify('based on novel or book')).toBe('based-on-novel-or-book');
    expect(slugify('  Ça & ça!  ')).toBe('ca-ca');
    expect(slugify('東京')).toBe('movies');
  });

  it('accepts theme and person IDs in browse input', () => {
    expect(discoverMoviesInput.parse({ keyword: 9715 })).toMatchObject({
      keyword: 9715,
      sort: 'top',
    });
    expect(discoverMoviesInput.parse({ person: 287, sort: 'popular' })).toMatchObject({
      person: 287,
    });
    expect(discoverMoviesInput.safeParse({ keyword: -1 }).success).toBe(false);
    expect(discoverMoviesInput.parse({ person: 7467, role: 'directing' }).role).toBe('directing');
    expect(discoverMoviesInput.parse({ person: 7467, role: 'all' }).role).toBe('all');
    expect(discoverMoviesInput.safeParse({ person: 7467, role: 'thanks' }).success).toBe(false);
  });
});
