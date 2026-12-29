import { describe, expect, it } from 'vitest';
import { mockFetch } from '../../../test/fetch-mock';
import { PermanentProviderError } from '../../common/errors';
import { TmdbAdapter } from './tmdb.adapter';
import { toTrailerDto } from '../../movies/movie-mapper';
import {
  TmdbClient,
  type TmdbMovieDetails,
  type TmdbVideo,
  fskFromTmdb,
  germanyFromTmdb,
  metadataFromDetails,
  metadataFromSummary,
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
    // Once in English, once in German.
    expect(fetchFn).toHaveBeenCalledTimes(2);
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

  it('asks for videos, credits, keywords, age ratings and offers in one details request', async () => {
    const fetchFn = mockFetch([
      {
        match: (url) =>
          url.pathname.endsWith('/movie/550') &&
          url.searchParams.get('append_to_response') ===
            'external_ids,videos,credits,keywords,release_dates,watch/providers,translations,images' &&
          url.searchParams.get('include_image_language') === 'de' &&
          url.searchParams.get('include_video_language') === 'en,null,de',
        body: { id: 550, title: 'Fight Club' },
      },
    ]);
    await new TmdbClient('k', fetchFn).getMovieDetails(550);
    expect(fetchFn).toHaveBeenCalledOnce();
  });

  it('passes the movie guide filters to discover', async () => {
    const fetchFn = mockFetch([
      { match: () => true, body: { page: 1, results: [], total_pages: 0, total_results: 0 } },
    ]);
    await new TmdbClient('k', fetchFn).discover({
      genres: { match: 'any', ids: [53, 28] },
      withoutGenreIds: [10751],
      anyKeywordIds: [470, 5265],
      withoutKeywordIds: [9715],
      minRuntimeMinutes: 60,
      maxRuntimeMinutes: 105,
      maxFsk: '0',
      streamingInGermanyOn: [8, 1796],
      releasedBefore: '2026-12-26',
      sort: 'top',
      minVotes: 300,
      page: 2,
    });
    const url = new URL(String(fetchFn.mock.calls[0]![0]));
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      with_genres: '53|28',
      without_genres: '10751',
      with_keywords: '470|5265',
      without_keywords: '9715',
      'with_runtime.gte': '60',
      'with_runtime.lte': '105',
      certification_country: 'DE',
      'certification.lte': '0',
      watch_region: 'DE',
      with_watch_providers: '8|1796',
      with_watch_monetization_types: 'flatrate|free|ads',
      page: '2',
    });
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

describe('Germany: FSK rating and where to watch', () => {
  const provider = (id: number, name: string, priority: number) => ({
    provider_id: id,
    provider_name: name,
    logo_path: `/${id}.png`,
    display_priority: priority,
  });
  const details: TmdbMovieDetails = {
    id: 218,
    title: 'The Terminator',
    release_dates: {
      results: [
        { iso_3166_1: 'US', release_dates: [{ certification: 'R', type: 3 }] },
        {
          iso_3166_1: 'DE',
          release_dates: [
            { certification: '18', release_date: '1985-03-21T00:00:00.000Z', type: 3 },
            { certification: '16', release_date: '2017-04-27T00:00:00.000Z', type: 5 },
            { certification: '', release_date: '2024-01-01T00:00:00.000Z', type: 4 },
          ],
        },
      ],
    },
    'watch/providers': {
      results: {
        DE: {
          link: 'https://www.themoviedb.org/movie/218-the-terminator/watch?locale=DE',
          flatrate: [provider(1796, 'Netflix Standard with Ads', 86), provider(8, 'Netflix', 1)],
          ads: [provider(613, 'Amazon Prime Video Free with Ads', 20)],
          free: [provider(219, 'ARD Mediathek', 31)],
          rent: [provider(2, 'Apple TV Store', 8), provider(10, 'Amazon Video', 10)],
          buy: [provider(10, 'Amazon Video', 10), provider(35, 'Rakuten TV', 26)],
        },
        US: { flatrate: [provider(15, 'Hulu', 3)] },
      },
    },
  };

  it('takes the FSK rating of the newest German release that has one', () => {
    expect(fskFromTmdb(details.release_dates?.results)).toBe('16');
    expect(fskFromTmdb([{ iso_3166_1: 'DE', release_dates: [{ certification: 'R' }] }])).toBe(null);
    expect(fskFromTmdb(undefined)).toBe(null);
  });

  it('ignores the lower ratings of TV airings when a cinema or disc release has one', () => {
    const release = (certification: string, release_date: string, type: number) => ({
      certification,
      release_date,
      type,
    });
    const german = (...release_dates: ReturnType<typeof release>[]) =>
      fskFromTmdb([{ iso_3166_1: 'DE', release_dates }]);
    // Parasite: FSK 16, shown by Arte as 12 (once as TV, once as digital).
    expect(
      german(
        release('16', '2019-10-17', 3),
        release('16', '2020-03-05', 5),
        release('12', '2022-05-15', 6),
        release('12', '2026-06-10', 4),
      ),
    ).toBe('16');
    expect(german(release('12', '2022-05-15', 4))).toBe('12');
  });

  it('keeps German offers in display order, each platform once per group', () => {
    expect(germanyFromTmdb(details)).toEqual({
      fsk: '16',
      link: 'https://www.themoviedb.org/movie/218-the-terminator/watch?locale=DE',
      stream: [
        { id: 8, name: 'Netflix', logoPath: '/8.png' },
        { id: 1796, name: 'Netflix Standard with Ads', logoPath: '/1796.png' },
      ],
      free: [
        { id: 613, name: 'Amazon Prime Video Free with Ads', logoPath: '/613.png' },
        { id: 219, name: 'ARD Mediathek', logoPath: '/219.png' },
      ],
      rentOrBuy: [
        { id: 2, name: 'Apple TV Store', logoPath: '/2.png' },
        { id: 10, name: 'Amazon Video', logoPath: '/10.png' },
        { id: 35, name: 'Rakuten TV', logoPath: '/35.png' },
      ],
    });
  });

  it('stores "nothing in Germany" as empty lists, and nothing when TMDB was not asked', () => {
    expect(
      germanyFromTmdb({ id: 1, title: 'X', release_dates: { results: [] }, 'watch/providers': {} }),
    ).toEqual({ fsk: null, link: null, stream: [], free: [], rentOrBuy: [] });
    expect(germanyFromTmdb({ id: 1, title: 'X' })).toBe(null);
    expect(metadataFromDetails({ id: 1, title: 'X' })).not.toHaveProperty('germany');
    expect(metadataFromDetails(details).germany?.fsk).toBe('16');
  });
});

describe('German texts', () => {
  const now = new Date('2026-12-29T12:00:00Z');
  const movie = (extra: Partial<TmdbMovieDetails>): TmdbMovieDetails => ({
    id: 129,
    title: 'Spirited Away',
    original_title: '千と千尋の神隠し',
    original_language: 'ja',
    ...extra,
  });

  it('come from the details: title, description, poster and trailer', () => {
    const video = { site: 'YouTube', type: 'Trailer', official: true, name: 'Trailer' };
    expect(
      metadataFromDetails(
        movie({
          translations: {
            translations: [
              { iso_639_1: 'de', iso_3166_1: 'AT', data: { title: 'Austria', overview: 'AT' } },
              { iso_639_1: 'fr', iso_3166_1: 'FR', data: { title: 'Le Voyage', overview: 'FR' } },
              {
                iso_639_1: 'de',
                iso_3166_1: 'DE',
                data: { title: 'Chihiros Reise ins Zauberland', overview: '' },
              },
            ],
          },
          images: { posters: [{ file_path: '/de.jpg' }, { file_path: '/other.jpg' }] },
          videos: {
            results: [
              { ...video, key: 'aaaaaaaaaaa', iso_639_1: 'en' },
              { ...video, key: 'bbbbbbbbbbb', iso_639_1: 'de', name: 'Trailer Deutsch' },
            ],
          },
        }),
        now,
      ),
    ).toMatchObject({
      title: 'Spirited Away',
      titleDe: 'Chihiros Reise ins Zauberland',
      overviewDe: 'AT',
      posterPathDe: '/de.jpg',
      trailerKey: 'aaaaaaaaaaa',
      trailerKeyDe: 'bbbbbbbbbbb',
      trailerNameDe: 'Trailer Deutsch',
      germanFetchedAt: now,
    });
  });

  it('are left empty where TMDB has none, and untouched when not asked for', () => {
    expect(metadataFromDetails(movie({ translations: { translations: [] } }), now)).toMatchObject({
      titleDe: null,
      overviewDe: null,
      posterPathDe: null,
      trailerKeyDe: null,
      germanFetchedAt: now,
    });
    expect(metadataFromDetails(movie({}), now)).not.toHaveProperty('titleDe');
  });

  it('are added to lists, without foreign titles; a failed request leaves them out', async () => {
    const page = (results: unknown[]) => ({ page: 1, results, total_pages: 1, total_results: 2 });
    const korean = { id: 2, original_title: '기생충', original_language: 'ko' };
    const english = page([
      { id: 1, title: 'The Terminator', original_title: 'The Terminator', original_language: 'en' },
      { ...korean, title: 'Parasite' },
    ]);
    const inLanguage = (language: string) => (url: URL) =>
      url.searchParams.get('language') === language;
    const list = await new TmdbClient(
      'k',
      mockFetch([
        { match: inLanguage('en-US'), body: english },
        {
          match: inLanguage('de-DE'),
          body: page([
            { id: 1, title: 'Terminator', overview: 'Eine Maschine …', poster_path: '/t.jpg' },
            { ...korean, title: '기생충', overview: '' },
          ]),
        },
      ]),
    ).popular();
    expect(list.map((entry) => metadataFromSummary(entry))).toMatchObject([
      { title: 'The Terminator', titleDe: 'Terminator', posterPathDe: '/t.jpg' },
      { title: 'Parasite', titleDe: null, overviewDe: null },
    ]);

    const withoutGerman = await new TmdbClient(
      'k',
      mockFetch([
        { match: inLanguage('en-US'), body: english },
        { match: inLanguage('de-DE'), status: 500, body: {} },
      ]),
    ).popular();
    expect(withoutGerman).toHaveLength(2);
    expect(metadataFromSummary(withoutGerman[0]!)).not.toHaveProperty('titleDe');
  });
});
