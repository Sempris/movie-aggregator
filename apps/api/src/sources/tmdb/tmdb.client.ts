import { type FskRating, isFskRating, normalizeScore, roundTo } from '@ratemix/shared';
import { PermanentProviderError, RateLimitedError, UpstreamError } from '../../common/errors';
import { type FetchFn, USER_AGENT, parseRetryAfterMs, requestJson } from '../../common/http';
import {
  MAX_CAST,
  MAX_THEMES,
  type StoredCredits,
  type StoredPerson,
  type StoredTheme,
  type StoredWriter,
} from '../../catalog/credits';
import {
  MAX_OFFERS,
  type StoredGermany,
  type StoredWatchOffer,
  isTmdbWatchLink,
} from '../../catalog/germany';
import type { MovieMetadataPatch, NormalizedRating } from '../adapter.types';

const API_BASE = 'https://api.themoviedb.org/3';
const IMAGE_BASE = 'https://image.tmdb.org/t/p';

export interface TmdbMovieSummary {
  id: number;
  title: string;
  original_title?: string;
  original_language?: string;
  overview?: string;
  release_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  popularity?: number;
  vote_average?: number;
  vote_count?: number;
  adult?: boolean;
  /** The same entry from TMDB's German list; missing when that request failed. */
  german?: { title?: string; overview?: string; poster_path?: string | null };
}

export interface TmdbVideo {
  /** YouTube video ID when site is "YouTube". */
  key: string;
  name?: string;
  site?: string;
  /** "Trailer", "Teaser", "Clip", "Featurette", "Behind the Scenes", ... */
  type?: string;
  official?: boolean;
  iso_639_1?: string | null;
  published_at?: string;
}

export interface TmdbCastMember {
  id: number;
  name: string;
  character?: string | null;
  order?: number;
  profile_path?: string | null;
}

export interface TmdbCrewMember {
  id: number;
  name: string;
  job?: string;
  department?: string;
}

export interface TmdbMovieDetails extends TmdbMovieSummary {
  imdb_id?: string | null;
  runtime?: number | null;
  genres?: Array<{ id: number; name: string }>;
  external_ids?: { imdb_id?: string | null };
  videos?: { results?: TmdbVideo[] };
  credits?: { cast?: TmdbCastMember[]; crew?: TmdbCrewMember[] };
  keywords?: { keywords?: Array<{ id: number; name: string }> };
  release_dates?: { results?: TmdbCountryReleases[] };
  translations?: {
    translations?: Array<{
      iso_639_1: string;
      iso_3166_1: string;
      /** Empty strings where the translation doesn't differ from, or lacks, the original. */
      data?: { title?: string; overview?: string };
    }>;
  };
  /** German posters only (include_image_language), best rated first. */
  images?: { posters?: Array<{ file_path: string }> };
  'watch/providers'?: { results?: Record<string, TmdbCountryWatchProviders | undefined> };
}

export interface TmdbCountryReleases {
  iso_3166_1: string;
  release_dates?: Array<{
    /** The country's age rating, e.g. "12" for FSK 12; often empty. */
    certification?: string;
    release_date?: string;
    /** 1 premiere, 2 limited theatrical, 3 theatrical, 4 digital, 5 physical, 6 TV. */
    type?: number;
  }>;
}

export interface TmdbWatchProvider {
  provider_id: number;
  provider_name: string;
  logo_path?: string | null;
  display_priority?: number;
}

export interface TmdbCountryWatchProviders {
  link?: string;
  flatrate?: TmdbWatchProvider[];
  free?: TmdbWatchProvider[];
  ads?: TmdbWatchProvider[];
  rent?: TmdbWatchProvider[];
  buy?: TmdbWatchProvider[];
}

export interface TmdbPage<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

export interface TmdbPerson {
  id: number;
  name: string;
  known_for_department?: string | null;
  profile_path?: string | null;
}

/** A movie in a person's filmography: a summary plus their role in it. */
export interface TmdbPersonMovieCredit extends TmdbMovieSummary {
  character?: string | null;
  job?: string;
  department?: string;
}

export interface TmdbDiscoverParams {
  genreId?: number;
  keywordId?: number;
  /** Inclusive YYYY-MM-DD bounds on the primary release date. */
  releasedAfter?: string;
  releasedBefore: string;
  sort: 'top' | 'popular';
  minVotes: number;
  page: number;
  /** Movies in all (or any) of these genres; `genreId` must be unset. */
  genres?: { match: 'all' | 'any'; ids: readonly number[] };
  withoutGenreIds?: readonly number[];
  /** Movies with at least one of these keywords; `keywordId` must be unset. */
  anyKeywordIds?: readonly number[];
  withoutKeywordIds?: readonly number[];
  minRuntimeMinutes?: number;
  maxRuntimeMinutes?: number;
  /** Highest German age rating. Movies without one are left out. */
  maxFsk?: FskRating;
  /** Included with a subscription or free on one of these platforms in Germany. */
  streamingInGermanyOn?: readonly number[];
}

export type TmdbImageSize = 'w92' | 'w185' | 'w342' | 'w500' | 'w780' | 'w1280' | 'original';

export function tmdbImageUrl(path: string | null | undefined, size: TmdbImageSize): string | null {
  return path ? `${IMAGE_BASE}/${size}${path}` : null;
}

function parseReleaseDate(value: string | undefined): { date: Date | null; year: number | null } {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { date: null, year: null };
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime())
    ? { date: null, year: null }
    : { date, year: date.getUTCFullYear() };
}

function normalizeImdbId(value: string | null | undefined): string | null {
  return value && /^tt\d{5,}$/.test(value) ? value : null;
}

/** YouTube video IDs are 11 URL-safe characters; anything else is never put into a URL. */
export function isYoutubeKey(key: string): boolean {
  return /^[A-Za-z0-9_-]{11}$/.test(key);
}

/** Languages asked for with the videos, best first: English, then no spoken language, then German. */
const TRAILER_LANGUAGES = ['en', null, 'de'] as const;

/** A trailer in German, or null: German visitors then get the usual one. */
export function pickGermanTrailer(
  videos: TmdbVideo[] | undefined,
): { key: string; name: string } | null {
  return pickTrailer((videos ?? []).filter((video) => video.iso_639_1 === 'de'));
}

/**
 * Picks the one trailer to show: YouTube only, trailers before teasers, official before fan
 * uploads, English before language-neutral before German, then the most recently published.
 */
export function pickTrailer(videos: TmdbVideo[] | undefined): { key: string; name: string } | null {
  const rank = (video: TmdbVideo) => {
    const language = TRAILER_LANGUAGES.indexOf(
      (video.iso_639_1 ?? null) as (typeof TRAILER_LANGUAGES)[number],
    );
    return [
      video.type === 'Trailer' ? 0 : 1,
      video.official ? 0 : 1,
      language === -1 ? TRAILER_LANGUAGES.length : language,
    ];
  };
  const candidates = (videos ?? []).filter(
    (video) =>
      video.site === 'YouTube' &&
      (video.type === 'Trailer' || video.type === 'Teaser') &&
      isYoutubeKey(video.key),
  );
  candidates.sort((a, b) => {
    const [ra, rb] = [rank(a), rank(b)];
    for (let index = 0; index < ra.length; index += 1) {
      if (ra[index] !== rb[index]) return ra[index]! - rb[index]!;
    }
    return Date.parse(b.published_at ?? '') - Date.parse(a.published_at ?? '') || 0;
  });
  const best = candidates[0];
  return best ? { key: best.key, name: best.name?.trim() || 'Trailer' } : null;
}

/** Writing credits shown on a movie page, in this order; other writing jobs are left out. */
const WRITING_JOBS = ['Screenplay', 'Writer', 'Story', 'Novel', 'Author'];

function uniquePeople<T extends StoredPerson>(list: T[], max: number): T[] {
  const seen = new Set<number>();
  return list.filter((person) => !seen.has(person.id) && seen.add(person.id)).slice(0, max);
}

/** Keeps the roles a movie page shows: director, writers, composer, cinematographer, top cast. */
export function creditsFromTmdb(credits: NonNullable<TmdbMovieDetails['credits']>): StoredCredits {
  const crew = credits.crew ?? [];
  const byJob = (jobs: string[]) =>
    crew
      .filter((member) => member.job && jobs.includes(member.job))
      .sort((a, b) => jobs.indexOf(a.job!) - jobs.indexOf(b.job!))
      .map((member) => ({ id: member.id, name: member.name, job: member.job! }));
  const person = ({ id, name }: StoredPerson): StoredPerson => ({ id, name });
  return {
    directors: uniquePeople(byJob(['Director']).map(person), 3),
    writers: uniquePeople<StoredWriter>(byJob(WRITING_JOBS), 4),
    music: uniquePeople(byJob(['Original Music Composer', 'Music']).map(person), 2),
    cinematography: uniquePeople(byJob(['Director of Photography']).map(person), 2),
    cast: [...(credits.cast ?? [])]
      .sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER))
      .slice(0, MAX_CAST)
      .map((member) => ({
        id: member.id,
        name: member.name,
        character: member.character?.trim() || null,
        profilePath: member.profile_path ?? null,
      })),
  };
}

export function themesFromTmdb(keywords: NonNullable<TmdbMovieDetails['keywords']>): StoredTheme[] {
  const themes = (keywords.keywords ?? [])
    .map((keyword) => ({ id: keyword.id, name: keyword.name.trim() }))
    .filter((theme) => theme.name);
  return uniquePeople(themes, MAX_THEMES);
}

/** Premiere, cinema and disc releases carry the FSK's own label. */
const LABELLED_RELEASE_TYPES = new Set([1, 2, 3, 5]);

/**
 * The FSK rating of the most recent German cinema or disc release that has one: titles are
 * sometimes re-rated for later releases (an 18 becoming a 16), and the newest rating is the one
 * that applies now. Streaming and TV entries only count when there is nothing else, because they
 * often hold the channel's own rating (Arte lists films rated 16 as 12).
 */
export function fskFromTmdb(releases: TmdbCountryReleases[] | undefined): FskRating | null {
  const german = releases?.find((country) => country.iso_3166_1 === 'DE');
  const rated = (german?.release_dates ?? []).flatMap((release) => {
    const fsk = release.certification?.trim();
    return isFskRating(fsk)
      ? [
          {
            fsk,
            date: release.release_date ?? '',
            labelled: LABELLED_RELEASE_TYPES.has(release.type ?? 0),
          },
        ]
      : [];
  });
  rated.sort((a, b) => Number(b.labelled) - Number(a.labelled) || b.date.localeCompare(a.date));
  return rated[0]?.fsk ?? null;
}

/** Merges TMDB's offer lists into one, each platform once, in TMDB's display order. */
function watchOffers(...lists: Array<TmdbWatchProvider[] | undefined>): StoredWatchOffer[] {
  const seen = new Set<number>();
  return lists
    .flatMap((list) => list ?? [])
    .filter((provider) => typeof provider.provider_id === 'number' && provider.provider_name)
    .sort(
      (a, b) =>
        (a.display_priority ?? Number.MAX_SAFE_INTEGER) -
        (b.display_priority ?? Number.MAX_SAFE_INTEGER),
    )
    .filter((provider) => !seen.has(provider.provider_id) && seen.add(provider.provider_id))
    .slice(0, MAX_OFFERS)
    .map((provider) => ({
      id: provider.provider_id,
      name: provider.provider_name.trim(),
      logoPath: provider.logo_path ?? null,
    }));
}

/** FSK rating and German offers; null when the payload asked for neither. */
export function germanyFromTmdb(movie: TmdbMovieDetails): StoredGermany | null {
  const watch = movie['watch/providers'];
  if (!movie.release_dates || !watch) return null;
  const de = watch.results?.['DE'];
  return {
    fsk: fskFromTmdb(movie.release_dates.results),
    link: isTmdbWatchLink(de?.link) ? de.link : null,
    stream: watchOffers(de?.flatrate),
    free: watchOffers(de?.free, de?.ads),
    rentOrBuy: watchOffers(de?.rent, de?.buy),
  };
}

function withGerman<T extends TmdbMovieSummary>(
  movies: readonly T[],
  german: readonly TmdbMovieSummary[],
): T[] {
  const byId = new Map(german.map((movie) => [movie.id, movie]));
  return movies.map((movie) => {
    const match = byId.get(movie.id);
    if (!match) return movie;
    const { title, overview, poster_path } = match;
    return { ...movie, german: { title, overview, poster_path } };
  });
}

/** Fields present in list/search payloads. Never overwrites detail-only fields. */
export function metadataFromSummary(
  movie: TmdbMovieSummary,
): Omit<MovieMetadataPatch, 'credits' | 'themes' | 'germany'> {
  const release = parseReleaseDate(movie.release_date);
  return {
    title: movie.title,
    originalTitle: movie.original_title ?? null,
    overview: movie.overview || null,
    releaseDate: release.date,
    releaseYear: release.year,
    posterPath: movie.poster_path ?? null,
    backdropPath: movie.backdrop_path ?? null,
    popularity: movie.popularity ?? null,
    ...(movie.german ? germanFromList(movie, movie.german) : {}),
  };
}

type GermanTexts = Pick<MovieMetadataPatch, 'titleDe' | 'overviewDe' | 'posterPathDe'>;

/**
 * TMDB's German lists fill gaps with the original title. For a Korean film without a German title
 * that would be 기생충, so the English one is shown instead.
 */
function germanFromList(
  movie: TmdbMovieSummary,
  german: NonNullable<TmdbMovieSummary['german']>,
): GermanTexts {
  const untranslated =
    german.title === movie.original_title && !['de', 'en'].includes(movie.original_language ?? '');
  return {
    titleDe: untranslated ? null : german.title || null,
    overviewDe: german.overview || null,
    posterPathDe: german.poster_path ?? null,
  };
}

/** German texts from the details' translations: Germany's if there is one, else Austria's or Switzerland's. */
function germanFromDetails(
  movie: TmdbMovieDetails,
  now: Date,
): Pick<
  MovieMetadataPatch,
  keyof GermanTexts | 'trailerKeyDe' | 'trailerNameDe' | 'germanFetchedAt'
> {
  if (!movie.translations) return {};
  const german = (movie.translations.translations ?? [])
    .filter((entry) => entry.iso_639_1 === 'de')
    .sort((a, b) => Number(b.iso_3166_1 === 'DE') - Number(a.iso_3166_1 === 'DE'));
  const first = (field: 'title' | 'overview') =>
    german.map((entry) => entry.data?.[field]?.trim()).find(Boolean) ?? null;
  const trailer = pickGermanTrailer(movie.videos?.results);
  return {
    titleDe: first('title') ?? (movie.original_language === 'de' ? movie.original_title : null),
    overviewDe: first('overview'),
    posterPathDe: movie.images?.posters?.[0]?.file_path ?? null,
    trailerKeyDe: trailer?.key ?? null,
    trailerNameDe: trailer?.name ?? null,
    germanFetchedAt: now,
  };
}

export function metadataFromDetails(
  movie: TmdbMovieDetails,
  now: Date = new Date(),
): MovieMetadataPatch {
  return {
    ...metadataFromSummary(movie),
    imdbId: normalizeImdbId(movie.imdb_id ?? movie.external_ids?.imdb_id),
    runtimeMinutes: movie.runtime && movie.runtime > 0 ? movie.runtime : null,
    genres: (movie.genres ?? []).map((genre) => genre.name),
    // Only details carry videos; a refresh that finds none clears a trailer TMDB has removed.
    ...trailerFields(movie),
    ...(movie.credits ? { credits: creditsFromTmdb(movie.credits) } : {}),
    ...(movie.keywords ? { themes: themesFromTmdb(movie.keywords) } : {}),
    ...germanyField(movie),
    ...germanFromDetails(movie, now),
  };
}

function germanyField(movie: TmdbMovieDetails): Pick<MovieMetadataPatch, 'germany'> {
  const germany = germanyFromTmdb(movie);
  return germany ? { germany } : {};
}

function trailerFields(
  movie: TmdbMovieDetails,
): Pick<MovieMetadataPatch, 'trailerKey' | 'trailerName'> {
  if (!movie.videos) return {};
  const trailer = pickTrailer(movie.videos.results);
  return { trailerKey: trailer?.key ?? null, trailerName: trailer?.name ?? null };
}

/** TMDB reports vote_average 0 for titles nobody has rated yet; treat that as "no score". */
export function tmdbRating(movie: TmdbMovieSummary): NormalizedRating | null {
  if (!movie.vote_count || movie.vote_count <= 0 || typeof movie.vote_average !== 'number') {
    return null;
  }
  return {
    rawValue: roundTo(movie.vote_average, 2),
    normalizedValue: normalizeScore(movie.vote_average, 0, 10),
    voteCount: movie.vote_count,
    rawPayload: { vote_average: movie.vote_average, vote_count: movie.vote_count },
  };
}

/**
 * Thin TMDB v3 client. Accepts either a v3 API key (sent as a query parameter) or a
 * v4 read access token (a JWT, sent as a Bearer header).
 */
export class TmdbClient {
  constructor(
    private readonly apiKey: string | undefined,
    private readonly fetchFn: FetchFn = fetch,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async searchMovies(query: string, page = 1): Promise<TmdbPage<TmdbMovieSummary>> {
    const body = await this.getList('/search/movie', {
      query,
      page: String(page),
      include_adult: 'false',
    });
    return body ?? { page, results: [], total_pages: 0, total_results: 0 };
  }

  /** Returns null when TMDB doesn't know the ID. */
  async getMovieDetails(tmdbId: number): Promise<TmdbMovieDetails | null> {
    return this.get<TmdbMovieDetails>(`/movie/${tmdbId}`, {
      append_to_response:
        'external_ids,videos,credits,keywords,release_dates,watch/providers,translations,images',
      include_image_language: 'de',
      include_video_language: 'en,null,de',
      language: 'en-US',
    });
  }

  /** /discover/movie: TMDB's whole catalog filtered by genre and release dates. */
  async discover(params: TmdbDiscoverParams): Promise<TmdbPage<TmdbMovieSummary>> {
    const query: Record<string, string> = {
      include_adult: 'false',
      include_video: 'false',
      page: String(params.page),
      sort_by: params.sort === 'top' ? 'vote_average.desc' : 'popularity.desc',
      'vote_count.gte': String(params.minVotes),
      'primary_release_date.lte': params.releasedBefore,
    };
    if (params.genreId) query['with_genres'] = String(params.genreId);
    if (params.keywordId) query['with_keywords'] = String(params.keywordId);
    if (params.releasedAfter) query['primary_release_date.gte'] = params.releasedAfter;
    // TMDB reads "," as "and", "|" as "or".
    if (params.genres?.ids.length) {
      query['with_genres'] = params.genres.ids.join(params.genres.match === 'all' ? ',' : '|');
    }
    if (params.withoutGenreIds?.length) {
      query['without_genres'] = params.withoutGenreIds.join(',');
    }
    if (params.anyKeywordIds?.length) query['with_keywords'] = params.anyKeywordIds.join('|');
    if (params.withoutKeywordIds?.length) {
      query['without_keywords'] = params.withoutKeywordIds.join(',');
    }
    if (params.minRuntimeMinutes) query['with_runtime.gte'] = String(params.minRuntimeMinutes);
    if (params.maxRuntimeMinutes) query['with_runtime.lte'] = String(params.maxRuntimeMinutes);
    if (params.maxFsk) {
      query['certification_country'] = 'DE';
      query['certification.lte'] = params.maxFsk;
    }
    if (params.streamingInGermanyOn?.length) {
      query['watch_region'] = 'DE';
      query['with_watch_providers'] = params.streamingInGermanyOn.join('|');
      query['with_watch_monetization_types'] = 'flatrate|free|ads';
    }
    const body = await this.getList('/discover/movie', query);
    return body ?? { page: params.page, results: [], total_pages: 0, total_results: 0 };
  }

  /** A keyword's name ("superhero"); null when TMDB doesn't know the ID. */
  getKeyword(keywordId: number): Promise<{ id: number; name: string } | null> {
    return this.get<{ id: number; name: string }>(`/keyword/${keywordId}`, {});
  }

  /** Returns null when TMDB doesn't know the person. */
  getPerson(personId: number): Promise<TmdbPerson | null> {
    return this.get<TmdbPerson>(`/person/${personId}`, { language: 'en-US' });
  }

  /** Every movie the person acted in (cast) or worked on (crew, one entry per job). */
  async getPersonMovieCredits(
    personId: number,
  ): Promise<{ cast: TmdbPersonMovieCredit[]; crew: TmdbPersonMovieCredit[] } | null> {
    type Credits = { cast?: TmdbPersonMovieCredit[]; crew?: TmdbPersonMovieCredit[] };
    const path = `/person/${personId}/movie_credits`;
    const [body, german] = await Promise.all([
      this.get<Credits>(path, { language: 'en-US' }),
      this.optional(this.get<Credits>(path, { language: 'de-DE' })),
    ]);
    if (!body) return null;
    const texts = [...(german?.cast ?? []), ...(german?.crew ?? [])];
    return { cast: withGerman(body.cast ?? [], texts), crew: withGerman(body.crew ?? [], texts) };
  }

  async trending(window: 'day' | 'week' = 'day'): Promise<TmdbMovieSummary[]> {
    const body = await this.getList(`/trending/movie/${window}`, {});
    return body?.results ?? [];
  }

  async popular(page = 1): Promise<TmdbMovieSummary[]> {
    const body = await this.getList('/movie/popular', { page: String(page) });
    return body?.results ?? [];
  }

  /**
   * A list in English with each movie's German title, description and poster added. The German
   * request is an extra: if it fails, the list still works.
   */
  private async getList(
    path: string,
    params: Record<string, string>,
  ): Promise<TmdbPage<TmdbMovieSummary> | null> {
    const [body, german] = await Promise.all([
      this.get<TmdbPage<TmdbMovieSummary>>(path, { ...params, language: 'en-US' }),
      this.optional(this.get<TmdbPage<TmdbMovieSummary>>(path, { ...params, language: 'de-DE' })),
    ]);
    return body ? { ...body, results: withGerman(body.results, german?.results ?? []) } : null;
  }

  private optional<T>(request: Promise<T | null>): Promise<T | null> {
    return request.catch(() => null);
  }

  private async get<T>(path: string, params: Record<string, string>): Promise<T | null> {
    if (!this.apiKey) {
      throw new PermanentProviderError('tmdb', 'TMDB_API_KEY is not configured');
    }
    const url = new URL(`${API_BASE}${path}`);
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': USER_AGENT,
    };
    if (this.apiKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    } else {
      url.searchParams.set('api_key', this.apiKey);
    }
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

    const response = await requestJson<T>(
      'tmdb',
      url.toString(),
      { headers },
      { fetchFn: this.fetchFn },
    );
    if (response.status === 404) return null;
    if (response.status === 429) {
      throw new RateLimitedError(
        'tmdb',
        parseRetryAfterMs(response.headers.get('retry-after'), 10_000),
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new PermanentProviderError('tmdb', 'API key was rejected (check TMDB_API_KEY)');
    }
    if (response.status < 200 || response.status >= 300 || response.body === null) {
      throw new UpstreamError(
        'tmdb',
        response.status,
        `unexpected response (HTTP ${response.status})`,
      );
    }
    return response.body;
  }
}
