import { describe, expect, it } from 'vitest';
import { toCreditsDto } from '../movies/movie-mapper';
import { creditsFromTmdb, metadataFromDetails, themesFromTmdb } from '../sources/tmdb/tmdb.client';
import { MAX_CAST, parseStoredCredits, parseStoredThemes } from './credits';

const tmdbCredits = {
  cast: [
    { id: 2, name: 'Brad Pitt', character: 'Tyler Durden', order: 1, profile_path: '/pitt.jpg' },
    { id: 1, name: 'Edward Norton', character: 'Narrator', order: 0, profile_path: '/norton.jpg' },
    { id: 3, name: 'Meat Loaf', character: '  ', order: 3, profile_path: null },
    ...Array.from({ length: 12 }, (_, index) => ({
      id: 100 + index,
      name: `Extra ${index}`,
      order: 10 + index,
    })),
  ],
  crew: [
    { id: 10, name: 'David Fincher', job: 'Director' },
    { id: 11, name: 'Chuck Palahniuk', job: 'Novel' },
    { id: 12, name: 'Jim Uhls', job: 'Screenplay' },
    { id: 12, name: 'Jim Uhls', job: 'Writer' },
    { id: 13, name: 'John King', job: 'Original Music Composer' },
    { id: 14, name: 'Jeff Cronenweth', job: 'Director of Photography' },
    { id: 15, name: 'Someone', job: 'Casting' },
    { id: 16, name: 'Stan', job: 'Characters' },
  ],
};

describe('credits from TMDB', () => {
  it('keeps the key roles, writers screenplay-first, and the top-billed cast in billing order', () => {
    const credits = creditsFromTmdb(tmdbCredits);
    expect(credits.directors).toEqual([{ id: 10, name: 'David Fincher' }]);
    expect(credits.writers).toEqual([
      { id: 12, name: 'Jim Uhls', job: 'Screenplay' },
      { id: 11, name: 'Chuck Palahniuk', job: 'Novel' },
    ]);
    expect(credits.music).toEqual([{ id: 13, name: 'John King' }]);
    expect(credits.cinematography).toEqual([{ id: 14, name: 'Jeff Cronenweth' }]);
    expect(credits.cast).toHaveLength(MAX_CAST);
    expect(credits.cast.slice(0, 3)).toEqual([
      { id: 1, name: 'Edward Norton', character: 'Narrator', profilePath: '/norton.jpg' },
      { id: 2, name: 'Brad Pitt', character: 'Tyler Durden', profilePath: '/pitt.jpg' },
      { id: 3, name: 'Meat Loaf', character: null, profilePath: null },
    ]);
  });

  it('keeps up to 12 distinct themes with their TMDB IDs', () => {
    const keywords = [
      { id: 851, name: 'dual identity' },
      { id: 1, name: ' insomnia ' },
      { id: 851, name: 'dual identity' },
      ...Array.from({ length: 20 }, (_, i) => ({ id: 100 + i, name: `k${i}` })),
    ];
    const themes = themesFromTmdb({ keywords });
    expect(themes.slice(0, 2)).toEqual([
      { id: 851, name: 'dual identity' },
      { id: 1, name: 'insomnia' },
    ]);
    expect(themes).toHaveLength(12);
  });

  it('only sets credits and themes when the details include them', () => {
    const base = { id: 550, title: 'Fight Club' };
    expect(metadataFromDetails(base)).not.toHaveProperty('credits');
    expect(metadataFromDetails(base)).not.toHaveProperty('themes');
    const full = metadataFromDetails({
      ...base,
      credits: { cast: [], crew: [] },
      keywords: { keywords: [] },
    });
    expect(full.credits).toEqual({
      directors: [],
      writers: [],
      music: [],
      cinematography: [],
      cast: [],
    });
    expect(full.themes).toEqual([]);
  });
});

describe('stored credits', () => {
  it('reads what was stored and drops malformed entries', () => {
    expect(parseStoredCredits(null)).toBeNull();
    expect(parseStoredCredits('nope')).toBeNull();
    expect(
      parseStoredCredits({
        directors: [{ id: 1, name: 'A' }, { id: 'x', name: 'B' }, null],
        writers: [{ id: 2, name: 'C' }],
        cast: [{ id: 3, name: 'D', character: '', profilePath: '/d.jpg' }],
      }),
    ).toEqual({
      directors: [{ id: 1, name: 'A' }],
      writers: [{ id: 2, name: 'C', job: 'Writer' }],
      music: [],
      cinematography: [],
      cast: [{ id: 3, name: 'D', character: null, profilePath: '/d.jpg' }],
    });
  });

  it('reads stored themes and treats anything else as not fetched', () => {
    expect(parseStoredThemes(null)).toBeNull();
    expect(parseStoredThemes({})).toBeNull();
    expect(parseStoredThemes([{ id: 9715, name: 'superhero' }, { name: 'no id' }])).toEqual([
      { id: 9715, name: 'superhero' },
    ]);
  });

  it('builds TMDB person links and photo URLs for the page', () => {
    const dto = toCreditsDto(creditsFromTmdb(tmdbCredits))!;
    expect(dto.directors[0]).toEqual({
      tmdbId: 10,
      name: 'David Fincher',
      url: 'https://www.themoviedb.org/person/10',
    });
    expect(dto.writers[1]).toMatchObject({ name: 'Chuck Palahniuk', job: 'Novel' });
    expect(dto.cast[0]).toMatchObject({
      name: 'Edward Norton',
      character: 'Narrator',
      photoUrl: 'https://image.tmdb.org/t/p/w185/norton.jpg',
    });
    expect(dto.cast[2]?.photoUrl).toBeNull();
    expect(toCreditsDto(null)).toBeNull();
  });
});
