import type { MovieDetailDto, RatingSourceDto, SourceRatingDto } from '@ratemix/shared';
import type { Page, Request } from '@playwright/test';

type Handler = (input: unknown) => unknown;

/**
 * Answers tRPC httpBatchLink requests: `/trpc/a,b?batch=1&input={"0":…,"1":…}` for queries,
 * a JSON body keyed by index for mutations. Records every procedure call for assertions.
 */
export async function mockTrpc(page: Page, handlers: Record<string, Handler>) {
  const calls: string[] = [];
  await page.route('**/trpc/**', async (route) => {
    const request: Request = route.request();
    const url = new URL(request.url());
    const paths = decodeURIComponent(url.pathname.replace(/^.*\/trpc\//, '')).split(',');
    const inputs: Record<string, unknown> =
      request.method() === 'GET'
        ? JSON.parse(url.searchParams.get('input') ?? '{}')
        : ((request.postDataJSON() as Record<string, unknown> | null) ?? {});

    const body = paths.map((path, index) => {
      calls.push(path);
      const handler = handlers[path];
      if (!handler) {
        return {
          error: {
            message: `No mock for ${path}`,
            code: -32004,
            data: { code: 'NOT_FOUND', httpStatus: 404, path },
          },
        };
      }
      return { result: { data: handler(inputs[String(index)]) } };
    });
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
  return calls;
}

const rating = (
  sourceId: SourceRatingDto['sourceId'],
  normalizedValue: number,
  rawDisplay: string,
): SourceRatingDto => ({
  sourceId,
  normalizedValue,
  rawValue: normalizedValue,
  rawDisplay,
  voteCount: 1000,
  fetchedAt: new Date().toISOString(),
});

export const sources: RatingSourceDto[] = [
  {
    id: 'tmdb',
    displayName: 'TMDB',
    provider: 'tmdb',
    providerDisplayName: 'TMDB',
    deliveredVia: null,
    description: '',
    scaleMin: 0,
    scaleMax: 10,
    rawFormat: 'out_of_10',
    defaultWeight: 1,
    sortOrder: 10,
    available: true,
  },
  {
    id: 'imdb',
    displayName: 'IMDb',
    provider: 'omdb',
    providerDisplayName: 'OMDb',
    deliveredVia: 'OMDb',
    description: '',
    scaleMin: 0,
    scaleMax: 10,
    rawFormat: 'out_of_10',
    defaultWeight: 1,
    sortOrder: 20,
    available: true,
  },
  {
    id: 'rotten_tomatoes',
    displayName: 'Rotten Tomatoes',
    provider: 'omdb',
    providerDisplayName: 'OMDb',
    deliveredVia: 'OMDb',
    description: '',
    scaleMin: 0,
    scaleMax: 100,
    rawFormat: 'percent',
    defaultWeight: 1,
    sortOrder: 30,
    available: true,
  },
  {
    id: 'metacritic',
    displayName: 'Metacritic',
    provider: 'omdb',
    providerDisplayName: 'OMDb',
    deliveredVia: 'OMDb',
    description: '',
    scaleMin: 0,
    scaleMax: 100,
    rawFormat: 'out_of_100',
    defaultWeight: 1,
    sortOrder: 40,
    available: true,
  },
  {
    id: 'trakt',
    displayName: 'Trakt',
    provider: 'trakt',
    providerDisplayName: 'Trakt',
    deliveredVia: null,
    description: '',
    scaleMin: 0,
    scaleMax: 10,
    rawFormat: 'out_of_10',
    defaultWeight: 1,
    sortOrder: 50,
    available: true,
  },
];

/** Fictional fixture: equal weights give (72 + 81 + 94 + 68 + 75) / 5 = 78. */
export const fixtureMovie: MovieDetailDto = {
  id: '00000000-0000-4000-8000-000000001001',
  tmdbId: 1001,
  imdbId: 'tt9000001',
  title: 'Harbor Lights',
  originalTitle: 'Harbor Lights',
  releaseYear: 2026,
  releaseDate: '2026-08-01',
  posterUrl: null,
  backdropUrl: null,
  overview: 'A fixture film used by the end-to-end tests.',
  runtimeMinutes: 118,
  genres: ['Drama'],
  ratings: [
    rating('tmdb', 72, '7.2/10'),
    rating('imdb', 81, '8.1/10'),
    rating('rotten_tomatoes', 94, '94%'),
    rating('metacritic', 68, '68/100'),
    rating('trakt', 75, '7.5/10'),
  ],
  ratingsPending: false,
  providers: [
    {
      provider: 'tmdb',
      configured: true,
      status: 'ok',
      lastAttemptAt: null,
      lastSuccessAt: null,
      message: null,
    },
    {
      provider: 'omdb',
      configured: true,
      status: 'ok',
      lastAttemptAt: null,
      lastSuccessAt: null,
      message: null,
    },
    {
      provider: 'trakt',
      configured: true,
      status: 'ok',
      lastAttemptAt: null,
      lastSuccessAt: null,
      message: null,
    },
  ],
  compositeScore: {
    score: 78,
    basedOn: ['tmdb', 'imdb', 'rotten_tomatoes', 'metacritic', 'trakt'],
  },
  links: { tmdb: 'https://www.themoviedb.org/movie/1001', imdb: null },
  trailer: null,
  credits: {
    directors: [{ tmdbId: 9001, name: 'Ada Reyes', url: 'https://www.themoviedb.org/person/9001' }],
    writers: [
      {
        tmdbId: 9002,
        name: 'Tom Okafor',
        url: 'https://www.themoviedb.org/person/9002',
        job: 'Screenplay',
      },
      {
        tmdbId: 9003,
        name: 'Lena Moss',
        url: 'https://www.themoviedb.org/person/9003',
        job: 'Novel',
      },
    ],
    music: [{ tmdbId: 9004, name: 'Iris Vale', url: 'https://www.themoviedb.org/person/9004' }],
    cinematography: [],
    cast: [
      {
        tmdbId: 9010,
        name: 'Mara Quinn',
        url: 'https://www.themoviedb.org/person/9010',
        character: 'Harbor Master',
        photoUrl: null,
      },
      {
        tmdbId: 9011,
        name: 'Joel Avery',
        url: 'https://www.themoviedb.org/person/9011',
        character: null,
        photoUrl: null,
      },
    ],
  },
  themes: [
    { tmdbId: 501, name: 'lighthouse' },
    { tmdbId: 502, name: 'coming of age' },
  ],
  fsk: '12',
  awards: {
    headline: 'Won 2 Oscars',
    headlineWon: true,
    wins: 41,
    nominations: 1,
    text: 'Won 2 Oscars. 41 wins & 1 nomination total',
  },
  watchDe: {
    stream: [
      {
        providerId: 8,
        name: 'Netflix',
        logoUrl: `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="red"/></svg>')}`,
        url: 'https://www.netflix.com/de/',
      },
    ],
    free: [],
    rentOrBuy: [
      {
        providerId: 2,
        name: 'Apple TV Store',
        logoUrl: null,
        url: 'https://tv.apple.com/de',
      },
      {
        providerId: 99999,
        name: 'Some New Service',
        logoUrl: null,
        url: 'https://www.themoviedb.org/movie/1001/watch?locale=DE',
      },
    ],
    overviewUrl: 'https://www.themoviedb.org/movie/1001/watch?locale=DE',
  },
};

export const defaultHandlers: Record<string, Handler> = {
  'sources.list': () => sources,
  'system.status': () => ({
    providers: { tmdb: true, omdb: true, trakt: true },
    oauthProviders: [],
    catalogSize: 1,
  }),
  'movies.getById': () => fixtureMovie,
  'movies.trending': () => ({ movies: [fixtureMovie], syncedAt: new Date().toISOString() }),
  'movies.popular': () => ({ movies: [], syncedAt: null }),
  'movies.discover': (input) => ({
    genre: (input as { genre?: string }).genre ?? null,
    decade: (input as { decade?: number }).decade ?? null,
    theme: null,
    person: null,
    sort: (input as { sort?: string }).sort ?? 'top',
    page: (input as { page?: number }).page ?? 1,
    totalPages: 1,
    totalResults: 0,
    results: [],
    origin: 'tmdb',
  }),
  'movies.guide': (input) => ({
    movies: [
      {
        movie: fixtureMovie,
        matchesAll: true,
        runtimeMinutes: 118,
        fsk: '12',
        tags: [{ tmdbId: 501, name: 'lighthouse' }],
        streamOn: fixtureMovie.watchDe!.stream,
      },
    ],
    page: (input as { page?: number }).page ?? 1,
    totalPages: 1,
    totalResults: 1,
    dropped: [],
  }),
  'auth.refresh': () => null,
};
