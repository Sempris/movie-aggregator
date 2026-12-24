import { describe, expect, it } from 'vitest';
import { mockFetch } from '../../../test/fetch-mock';
import { PermanentProviderError } from '../../common/errors';
import { TmdbAdapter } from './tmdb.adapter';
import { toTrailerDto } from '../../movies/movie-mapper';
import {
  TmdbClient,
  type TmdbVideo,
  metadataFromDetails,
  pickTrailer,
  tmdbImageUrl,
  tmdbRating,
} from './tmdb.client';

describe('TmdbClient', () => {
  it('sends v3 keys as a query parameter', async () => {
    const fetchFn = mockFetch([
      {
        match: (url) => url.searchParams.get('api_key') === 'v3key',
        body: { page: 1, results: [], total_pages: 0, total_results: 0 },
      },
    ]);
    await new TmdbClient('v3key', fetchFn).searchMovies('heat');
    expect(fetchFn).toHaveBeenCalledOnce();
  });

  it('sends v4 read access tokens as a Bearer header', async () => {
    const fetchFn = mockFetch([
      {
        match: (url, init) =>
          !url.searchParams.has('api_key') &&
          (init?.headers as Record<string, string>).Authorization === 'Bearer eyJhbGciOi.token',
        body: { id: 1, title: 'x' },
      },
    ]);
    await new TmdbClient('eyJhbGciOi.token', fetchFn).getMovieDetails(1);
    expect(fetchFn).toHaveBeenCalledOnce();
  });

  it('asks for videos, credits and keywords in the same details request', async () => {
    const fetchFn = mockFetch([
      {
        match: (url) =>
          url.pathname.endsWith('/movie/550') &&
          url.searchParams.get('append_to_response') === 'external_ids,videos,credits,keywords' &&
          url.searchParams.get('include_video_language') === 'en,null,de',
        body: { id: 550, title: 'Fight Club' },
      },
    ]);
    await new TmdbClient('k', fetchFn).getMovieDetails(550);
    expect(fetchFn).toHaveBeenCalledOnce();
  });

  it('returns null for unknown titles and rejects bad keys permanently', async () => {
    const notFound = mockFetch([
      { match: () => true, status: 404, body: { status_message: 'not found' } },
    ]);
    expect(await new TmdbClient('k', notFound).getMovieDetails(999)).toBeNull();
    const unauthorized = mockFetch([{ match: () => true, status: 401, body: {} }]);
    await expect(new TmdbClient('k', unauthorized).getMovieDetails(1)).rejects.toBeInstanceOf(
      PermanentProviderError,
    );
  });
});

describe('TMDB mapping', () => {
  const details = {
    id: 949,
    title: 'Heat',
    original_title: 'Heat',
    overview: 'A group of professional bank robbers…',
    release_date: '1995-12-15',
    poster_path: '/poster.jpg',
    backdrop_path: null,
    popularity: 42.5,
    vote_average: 7.9,
    vote_count: 7000,
    runtime: 170,
    genres: [{ id: 1, name: 'Crime' }],
    external_ids: { imdb_id: 'tt0113277' },
  };

  it('maps details into metadata, including the IMDb ID', () => {
    expect(metadataFromDetails(details)).toMatchObject({
      imdbId: 'tt0113277',
      releaseYear: 1995,
      runtimeMinutes: 170,
      genres: ['Crime'],
    });
    expect(metadataFromDetails({ ...details, release_date: '' }).releaseDate).toBeNull();
  });

  it('ignores unrated titles and normalizes the community score', () => {
    expect(tmdbRating({ ...details, vote_count: 0, vote_average: 0 })).toBeNull();
    expect(tmdbRating(details)).toMatchObject({
      rawValue: 7.9,
      normalizedValue: 79,
      voteCount: 7000,
    });
    expect(TmdbAdapter.resultFromDetails(details)).toMatchObject({
      status: 'ok',
      ratings: { tmdb: { normalizedValue: 79 } },
    });
  });

  it('builds image URLs', () => {
    expect(tmdbImageUrl('/a.jpg', 'w342')).toBe('https://image.tmdb.org/t/p/w342/a.jpg');
    expect(tmdbImageUrl(null, 'w342')).toBeNull();
  });
});

describe('trailers', () => {
  const video = (overrides: Partial<TmdbVideo>): TmdbVideo => ({
    key: 'aaaaaaaaaaa',
    name: 'Trailer',
    site: 'YouTube',
    type: 'Trailer',
    official: true,
    iso_639_1: 'en',
    published_at: '2020-01-01T00:00:00.000Z',
    ...overrides,
  });

  it('prefers official English YouTube trailers, newest first', () => {
    const picked = pickTrailer([
      video({ key: 'teaser00000', type: 'Teaser' }),
      video({ key: 'fanmade0000', official: false }),
      video({ key: 'german00000', iso_639_1: 'de' }),
      video({ key: 'vimeo000000', site: 'Vimeo' }),
      video({ key: 'featurette0', type: 'Featurette' }),
      video({ key: 'older000000', name: 'Official Trailer', published_at: '2019-05-01T00:00:00Z' }),
      video({ key: 'newer000000', name: 'Final Trailer', published_at: '2020-06-01T00:00:00Z' }),
    ]);
    expect(picked).toEqual({ key: 'newer000000', name: 'Final Trailer' });
  });

  it('falls back to a teaser, then other languages, and skips unusable videos', () => {
    expect(pickTrailer([video({ key: 'teaser00000', type: 'Teaser' })])?.key).toBe('teaser00000');
    expect(pickTrailer([video({ key: 'german00000', iso_639_1: 'de' })])?.key).toBe('german00000');
    expect(pickTrailer([video({ key: 'bad key"><x' })])).toBeNull();
    expect(pickTrailer([video({ type: 'Clip' }), video({ site: 'Vimeo' })])).toBeNull();
    expect(pickTrailer(undefined)).toBeNull();
  });

  it('stores the trailer from details, and clears it when TMDB has none', () => {
    const base = { id: 550, title: 'Fight Club' };
    expect(
      metadataFromDetails({ ...base, videos: { results: [video({ name: ' Trailer 2 ' })] } }),
    ).toMatchObject({
      trailerKey: 'aaaaaaaaaaa',
      trailerName: 'Trailer 2',
    });
    expect(metadataFromDetails({ ...base, videos: { results: [] } })).toMatchObject({
      trailerKey: null,
      trailerName: null,
    });
    // Without a videos block (older callers) the stored trailer is left alone.
    expect(metadataFromDetails(base)).not.toHaveProperty('trailerKey');
  });

  it('builds privacy-enhanced embed and watch links', () => {
    expect(toTrailerDto('dfeUzm6KF4g', 'Official Trailer')).toEqual({
      name: 'Official Trailer',
      embedUrl: 'https://www.youtube-nocookie.com/embed/dfeUzm6KF4g?autoplay=1&rel=0',
      watchUrl: 'https://www.youtube.com/watch?v=dfeUzm6KF4g',
    });
    expect(toTrailerDto(null, null)).toBeNull();
    expect(toTrailerDto('../../evil', 'x')).toBeNull();
  });
});
