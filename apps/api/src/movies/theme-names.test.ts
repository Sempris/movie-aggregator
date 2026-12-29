import { GENRES } from '@ratemix/shared';
import { describe, expect, it } from 'vitest';
import type { CachedMovie } from '../catalog/cached-movie';
import { toDetailDto, toSummaryDto } from './movie-mapper';
import { toThemeDtos } from './theme-names';

describe('German movies', () => {
  const themes = [
    { id: 1, name: 'some niche tag' },
    { id: 4379, name: 'time travel' },
    { id: 9715, name: 'Superhero' },
  ];
  const movie: CachedMovie = {
    id: 'a',
    tmdbId: 1,
    imdbId: null,
    title: 'The Intouchables',
    originalTitle: 'Intouchables',
    overview: 'English text',
    releaseDate: null,
    releaseYear: 2011,
    posterPath: '/en.jpg',
    backdropPath: null,
    runtimeMinutes: 112,
    genres: [GENRES[0]!.name],
    trailerKey: 'aaaaaaaaaaa',
    trailerName: 'Trailer',
    themes,
    titleDe: 'Ziemlich beste Freunde',
    overviewDe: null,
    posterPathDe: '/de.jpg',
    trailerKeyDe: 'bbbbbbbbbbb',
    trailerNameDe: 'Trailer Deutsch',
    detailsFetchedAt: null,
    ratings: [],
    syncs: [],
  };
  const configured = { tmdb: true, omdb: false, trakt: true };
  const detail = (language: 'en' | 'de') =>
    toDetailDto(movie, [], configured, {} as never, new Date(), language);

  it('translate known tags and put the others last', () => {
    expect(toThemeDtos(themes, 'de').map((theme) => theme.name)).toEqual([
      'Zeitreise',
      'Superheld',
      'some niche tag',
    ]);
    expect(toThemeDtos(themes, 'en').map((theme) => theme.name)).toEqual(
      themes.map((theme) => theme.name),
    );
  });

  it('use German texts where there are some, English otherwise', () => {
    const german = detail('de');
    expect(german).toMatchObject({
      title: 'Ziemlich beste Freunde',
      overview: 'English text',
      trailer: { name: 'Trailer Deutsch' },
    });
    expect(german.posterUrl).toContain('/de.jpg');
    expect(german.providers.find((entry) => entry.provider === 'omdb')?.message).toBe(
      'Auf diesem Server nicht eingerichtet',
    );
    const english = detail('en');
    expect(english).toMatchObject({ title: 'The Intouchables', trailer: { name: 'Trailer' } });
    expect(toSummaryDto({ ...movie, titleDe: null }, [], new Date(), 'de').title).toBe(
      'The Intouchables',
    );
  });
});
