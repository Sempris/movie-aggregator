import { Injectable, Logger } from '@nestjs/common';
import {
  type BrowsePersonDto,
  type DiscoverMoviesInput,
  type GuideDropped,
  type GuideInput,
  type GuideMovieDto,
  type GuideResultDto,
  type Language,
  type PersonRoleFilter,
  type MovieByTmdbIdInput,
  type MovieDetailDto,
  type MovieDiscoverDto,
  type MovieListDto,
  type MovieSearchDto,
  type SearchMoviesInput,
  type ThemeDto,
  findGenre,
  roleForDepartment,
} from '@ratemix/shared';
import { TRPCError } from '@trpc/server';
import type { CachedMovie } from '../catalog/cached-movie';
import { IngestionService } from '../catalog/ingestion.service';
import { MovieCacheService } from '../catalog/movie-cache.service';
import { type CatalogList, RatingsRepository } from '../catalog/ratings.repository';
import { SourcesService } from '../catalog/sources.service';
import { errorMessage } from '../common/errors';
import { RedisService } from '../core/redis.service';
import { PreferencesService } from '../preferences/preferences.service';
import { AdapterRegistry } from '../sources/adapter-registry';
import { TmdbAdapter } from '../sources/tmdb/tmdb.adapter';
import {
  TmdbClient,
  type TmdbMovieSummary,
  type TmdbPage,
  type TmdbPersonMovieCredit,
  tmdbImageUrl,
} from '../sources/tmdb/tmdb.client';
import type { MoviesApi, Viewer } from '../trpc/deps';
import {
  SHORT_LIST,
  discoverParams,
  lowerVoteTiers,
  personRoles,
  rankPersonMovies,
} from './discover-params';
import {
  GUIDE_MIN_MATCHES,
  GUIDE_VOTE_TIERS,
  fitsGuide,
  guideAttempts,
  guideDiscoverParams,
  guideProviderIds,
  guideTagIds,
  interleave,
} from './guide-query';
import { toDetailDto, toSummaryDto } from './movie-mapper';
import { toThemeDtos } from './theme-names';
import { toWatchProvidersDto } from './watch-platforms';

const SEARCH_CACHE_SECONDS = 6 * 3600;
/** Top search results get their missing ratings fetched in the background. */
const SEARCH_PREFETCH_COUNT = 3;

interface CachedSearch {
  totalPages: number;
  movieIds: string[];
}

interface CachedDiscover extends CachedSearch {
  totalResults: number;
}

/** TMDB serves at most 500 pages; nobody pages that far, and capping keeps cache keys bounded. */
const MAX_PAGES = 50;
/** Theme and person names rarely change. */
const LOOKUP_CACHE_SECONDS = 7 * 24 * 3600;

const GUIDE_PAGE_SIZE = 20;
/** Details fetched at once for a guide page; TMDB allows ~40 requests a second. */
const GUIDE_DETAILS_CONCURRENCY = 8;
/** Platform logos per movie when the visitor didn't name any services. */
const GUIDE_MAX_PLATFORMS = 3;

interface CachedGuidePage {
  movieIds: string[];
  /** With something in `dropped`: the few movies that matched every answer. */
  exactIds: string[];
  totalPages: number;
  totalResults: number | null;
  dropped: GuideDropped[];
}

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

@Injectable()
export class MoviesService implements MoviesApi {
  private readonly logger = new Logger(MoviesService.name);
  private readonly listBootstrap = new Map<CatalogList, Promise<void>>();

  constructor(
    private readonly tmdb: TmdbClient,
    private readonly repository: RatingsRepository,
    private readonly cache: MovieCacheService,
    private readonly ingestion: IngestionService,
    private readonly preferences: PreferencesService,
    private readonly sources: SourcesService,
    private readonly registry: AdapterRegistry,
    private readonly redis: RedisService,
  ) {}

  /**
   * Live TMDB catalog search (cached for a few hours), falling back to titles already
   * in Postgres when TMDB is unavailable or not configured.
   */
  async search(input: SearchMoviesInput, viewer: Viewer): Promise<MovieSearchDto> {
    const query = input.query.trim();
    const now = new Date();
    const definitions = await this.sources.definitions();

    if (this.tmdb.isConfigured()) {
      try {
        const found = await this.searchTmdb(query, input.page, now);
        const movies = await this.cache.getMany(found.movieIds);
        const ordered = found.movieIds.flatMap((id) => (movies.has(id) ? [movies.get(id)!] : []));
        void this.prefetch(ordered.slice(0, SEARCH_PREFETCH_COUNT), now);
        return {
          query,
          page: input.page,
          totalPages: found.totalPages,
          origin: 'tmdb',
          results: ordered.map((movie) => toSummaryDto(movie, definitions, now, viewer.language)),
        };
      } catch (error) {
        this.logger.warn(
          { err: errorMessage(error) },
          'TMDB search failed; searching local catalog',
        );
      }
    }

    const pageSize = 20;
    const ids = await this.repository.searchLocal(query, input.page, pageSize);
    const movies = await this.cache.getMany(ids);
    return {
      query,
      page: input.page,
      totalPages: ids.length === pageSize ? input.page + 1 : input.page,
      origin: 'local',
      results: ids.flatMap((id) => {
        const movie = movies.get(id);
        return movie ? [toSummaryDto(movie, definitions, now, viewer.language)] : [];
      }),
    };
  }

  /**
   * Browsing by genre and/or decade through TMDB's discover endpoint (cached for a few hours),
   * falling back to titles already in Postgres when TMDB is unavailable or not configured.
   */
  async discover(input: DiscoverMoviesInput, viewer: Viewer): Promise<MovieDiscoverDto> {
    const now = new Date();
    const genre = findGenre(input.genre);
    const [definitions, theme, person] = await Promise.all([
      this.sources.definitions(),
      input.keyword !== undefined ? this.themeInfo(input.keyword, viewer.language) : null,
      input.person !== undefined ? this.personInfo(input.person) : null,
    ]);
    const base = {
      genre: genre?.slug ?? null,
      decade: input.decade ?? null,
      theme,
      person,
      sort: input.sort,
      page: input.page,
    };

    if (this.tmdb.isConfigured()) {
      try {
        let found: CachedDiscover;
        if (input.person !== undefined) {
          const personList = await this.personMovies(input, person?.knownFor ?? null, now);
          found = personList;
          if (base.person) {
            base.person = { ...base.person, roles: personList.roles, role: personList.role };
          }
        } else {
          found = await this.discoverTmdb(input, now);
        }
        let movies = await this.cache.getMany(found.movieIds);
        const ordered = found.movieIds.flatMap((id) => (movies.has(id) ? [movies.get(id)!] : []));
        // Unlike search (a few likely hits), every card on a browse page shows its sources, so all
        // of them get their missing ratings. Background fetches stay within the OMDb budget for
        // non-interactive work, and each title is only fetched once. Awaited, so the response
        // already says which titles are pending and the page knows to check back.
        const requested = await this.prefetch(ordered, now);
        if (requested > 0) movies = await this.cache.getMany(found.movieIds);
        return {
          ...base,
          totalPages: found.totalPages,
          totalResults: found.totalResults,
          origin: 'tmdb',
          results: found.movieIds.flatMap((id) => {
            const movie = movies.get(id);
            return movie ? [toSummaryDto(movie, definitions, now, viewer.language)] : [];
          }),
        };
      } catch (error) {
        this.logger.warn(
          { err: errorMessage(error) },
          'TMDB discover failed; browsing local catalog',
        );
      }
    }

    const pageSize = 20;
    const ids = await this.repository.discoverLocal({
      genreName: genre?.name,
      fromYear: input.decade,
      toYear: input.decade !== undefined ? input.decade + 9 : undefined,
      keywordId: input.keyword,
      personId: input.person,
      sort: input.sort,
      page: input.page,
      pageSize,
    });
    const movies = await this.cache.getMany(ids);
    const results = ids.flatMap((id) => {
      const movie = movies.get(id);
      return movie ? [toSummaryDto(movie, definitions, now, viewer.language)] : [];
    });
    return {
      ...base,
      totalPages: ids.length === pageSize ? input.page + 1 : input.page,
      totalResults: (input.page - 1) * pageSize + results.length,
      origin: 'local',
      results,
    };
  }

  async getById(input: MovieByTmdbIdInput, viewer: Viewer): Promise<MovieDetailDto> {
    const now = new Date();
    let movie = await this.loadByTmdbId(input.tmdbId);

    if (!movie || !movie.detailsFetchedAt) {
      movie = (await this.importDetails(input.tmdbId, movie, now)) ?? movie;
    }
    if (!movie) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'This title is not in the catalog' });
    }

    const requested = await this.ingestion.ensureRatings(movie, 'on_demand', now);
    if (requested.length > 0) movie = (await this.cache.get(movie.id)) ?? movie;
    void this.repository.touchViewed(movie.id, now).catch(() => undefined);

    const [definitions, preferences] = await Promise.all([
      this.sources.definitions(),
      this.preferences.resolveFor(viewer.userId),
    ]);
    return toDetailDto(
      movie,
      definitions,
      this.registry.configuredMap(),
      preferences,
      now,
      viewer.language,
    );
  }

  trending(viewer: Viewer): Promise<MovieListDto> {
    return this.list('trending', viewer);
  }

  popular(viewer: Viewer): Promise<MovieListDto> {
    return this.list('popular', viewer);
  }

  private async list(list: CatalogList, viewer: Viewer): Promise<MovieListDto> {
    let entries = await this.repository.getList(list);
    if (entries.movieIds.length === 0 && this.tmdb.isConfigured()) {
      // First run before the worker's catalog sync: fill the list once, shared by concurrent requests.
      let pending = this.listBootstrap.get(list);
      if (!pending) {
        pending = this.bootstrapList(list).finally(() => this.listBootstrap.delete(list));
        this.listBootstrap.set(list, pending);
      }
      await pending.catch((error) =>
        this.logger.warn({ list, err: errorMessage(error) }, 'Could not bootstrap list from TMDB'),
      );
      entries = await this.repository.getList(list);
    }
    const now = new Date();
    const [movies, definitions] = await Promise.all([
      this.cache.getMany(entries.movieIds),
      this.sources.definitions(),
    ]);
    return {
      syncedAt: entries.syncedAt?.toISOString() ?? null,
      movies: entries.movieIds.flatMap((id) => {
        const movie = movies.get(id);
        return movie ? [toSummaryDto(movie, definitions, now, viewer.language)] : [];
      }),
    };
  }

  private async bootstrapList(list: CatalogList): Promise<void> {
    const now = new Date();
    const summaries =
      list === 'trending' ? await this.tmdb.trending('day') : await this.tmdb.popular(1);
    const ids = await this.repository.upsertFromTmdbSummaries(summaries, now);
    await this.repository.replaceList(list, ids, now);
    await this.cache.invalidate(ids);
    void this.prefetch([...(await this.cache.getMany(ids)).values()], now);
  }

  private async loadByTmdbId(tmdbId: number): Promise<CachedMovie | null> {
    const id = await this.cache.findIdByTmdbId(tmdbId);
    return id ? this.cache.get(id) : null;
  }

  /**
   * Catalog miss: TMDB is the catalog, so fetch its details synchronously (it's fast and
   * generously rate limited). Rating-only providers are never called on the request path.
   */
  private async importDetails(
    tmdbId: number,
    existing: CachedMovie | null,
    now: Date,
  ): Promise<CachedMovie | null> {
    if (!this.tmdb.isConfigured()) return null;
    try {
      const details = await this.tmdb.getMovieDetails(tmdbId);
      if (!details) return null;
      const movieId = existing?.id ?? (await this.repository.ensureMovie(tmdbId, details.title));
      const adapter = this.registry.get('tmdb');
      await this.repository.applyAdapterResult(
        movieId,
        'tmdb',
        adapter.sourceIds,
        TmdbAdapter.resultFromDetails(details),
        now,
      );
      await this.cache.invalidate(movieId);
      return this.cache.get(movieId);
    } catch (error) {
      this.logger.warn({ tmdbId, err: errorMessage(error) }, 'Fetching TMDB details failed');
      if (!existing) {
        throw new TRPCError({
          code: 'SERVICE_UNAVAILABLE',
          message: 'The movie catalog is temporarily unavailable. Try again shortly.',
        });
      }
      return null;
    }
  }

  private async searchTmdb(query: string, page: number, now: Date): Promise<CachedSearch> {
    const key = `search:tmdb:v2:${page}:${query.toLowerCase()}`;
    const cached = await this.redis.client.get(key).catch(() => null);
    if (cached) {
      const parsed = JSON.parse(cached) as CachedSearch;
      const present = await this.cache.getMany(parsed.movieIds);
      if (present.size === parsed.movieIds.length) return parsed;
    }
    const response = await this.tmdb.searchMovies(query, page);
    const movieIds = await this.repository.upsertFromTmdbSummaries(response.results, now);
    await this.cache.invalidate(movieIds);
    const result: CachedSearch = {
      totalPages: Math.min(response.total_pages, MAX_PAGES),
      movieIds,
    };
    await this.redis.client
      .set(key, JSON.stringify(result), 'EX', SEARCH_CACHE_SECONDS)
      .catch(() => undefined);
    return result;
  }

  /**
   * A theme's name, cached for a week. Unknown IDs are a 404; when TMDB can't be reached the list
   * still loads, just without the name.
   */
  private async themeInfo(keywordId: number, language: Language): Promise<ThemeDto | null> {
    const keyword = await this.cachedLookup(`theme:tmdb:v1:${keywordId}`, () =>
      this.tmdb.getKeyword(keywordId),
    );
    return keyword ? toThemeDtos([keyword], language)[0]! : null;
  }

  private async personInfo(personId: number): Promise<BrowsePersonDto | null> {
    const person = await this.cachedLookup(`person:tmdb:v1:${personId}`, () =>
      this.tmdb.getPerson(personId),
    );
    return person
      ? {
          tmdbId: person.id,
          name: person.name,
          knownFor: person.known_for_department ?? null,
          photoUrl: tmdbImageUrl(person.profile_path, 'w185'),
          url: `https://www.themoviedb.org/person/${person.id}`,
          // Filled in from their filmography when TMDB is reachable.
          roles: [],
          role: 'all',
        }
      : null;
  }

  private async cachedLookup<T>(key: string, fetch: () => Promise<T | null>): Promise<T | null> {
    const cached = await this.redis.client.get(key).catch(() => null);
    if (cached) return JSON.parse(cached) as T;
    if (!this.tmdb.isConfigured()) return null;
    let value: T | null;
    try {
      value = await fetch();
    } catch (error) {
      this.logger.warn({ key, err: errorMessage(error) }, 'TMDB lookup failed');
      return null;
    }
    if (!value) throw new TRPCError({ code: 'NOT_FOUND', message: 'TMDB has no such entry' });
    await this.redis.client
      .set(key, JSON.stringify(value), 'EX', LOOKUP_CACHE_SECONDS)
      .catch(() => undefined);
    return value;
  }

  /**
   * A person's movies from their TMDB filmography (cast and real crew work; "Thanks" credits are
   * left out), ranked and paged here. The filmography is cached; only the page shown is stored.
   */
  private async personMovies(
    input: DiscoverMoviesInput,
    knownFor: string | null,
    now: Date,
  ): Promise<CachedDiscover & { roles: BrowsePersonDto['roles']; role: PersonRoleFilter }> {
    const personId = input.person!;
    const { sort, page } = input;
    const key = `person-movies:tmdb:v2:${personId}:${isoDay(now)}`;
    const cached = await this.redis.client.get(key).catch(() => null);
    let credits: { cast: TmdbPersonMovieCredit[]; crew: TmdbPersonMovieCredit[] };
    if (cached) {
      credits = JSON.parse(cached) as typeof credits;
    } else {
      const fetched = await this.tmdb.getPersonMovieCredits(personId);
      if (!fetched) throw new TRPCError({ code: 'NOT_FOUND', message: 'TMDB has no such person' });
      credits = fetched;
      await this.redis.client
        .set(key, JSON.stringify(credits), 'EX', SEARCH_CACHE_SECONDS)
        .catch(() => undefined);
    }
    const roles = personRoles(credits, now);
    // No role asked for: the department TMDB says they're known for, if they have work in it.
    const preferred = roleForDepartment(knownFor)?.slug;
    const role =
      (input.role as PersonRoleFilter | undefined) ??
      (preferred && roles.some((entry) => entry.slug === preferred) ? preferred : 'all');
    const ranked = rankPersonMovies(credits, sort, now, role);
    const pageSize = 20;
    const slice = ranked.slice((page - 1) * pageSize, page * pageSize);
    const movieIds = await this.repository.upsertFromTmdbSummaries(slice, now);
    await this.cache.invalidate(movieIds);
    return {
      totalPages: Math.min(Math.ceil(ranked.length / pageSize), MAX_PAGES),
      totalResults: ranked.length,
      movieIds,
      roles,
      role,
    };
  }

  /**
   * The movie guide's results: TMDB's catalog filtered by the visitor's answers. When too few
   * movies match, it leaves out the least important answers and says which.
   */
  async guide(input: GuideInput, viewer: Viewer): Promise<GuideResultDto> {
    const now = new Date();
    let found: CachedGuidePage;
    try {
      found = await this.guidePage(input, now);
    } catch (error) {
      this.logger.warn({ err: errorMessage(error) }, 'Movie guide lookup failed');
      throw new TRPCError({
        code: 'SERVICE_UNAVAILABLE',
        message: "The movie catalog can't be reached right now. Try again in a moment.",
      });
    }
    const definitions = await this.sources.definitions();
    let movies = await this.cache.getMany(found.movieIds);
    if ((await this.prefetch([...movies.values()], now)) > 0) {
      movies = await this.cache.getMany(found.movieIds);
    }
    const tagIds = guideTagIds(input);
    const exact = new Set(found.exactIds);
    const providerIds = new Set(guideProviderIds(input));
    return {
      page: input.page,
      totalPages: found.totalPages,
      totalResults: found.totalResults,
      dropped: found.dropped,
      movies: found.movieIds.flatMap((id): GuideMovieDto[] => {
        const movie = movies.get(id);
        if (!movie) return [];
        const watch = toWatchProvidersDto(movie.germany, movie.tmdbId);
        const streams = [...(watch?.stream ?? []), ...(watch?.free ?? [])];
        return [
          {
            movie: toSummaryDto(movie, definitions, now, viewer.language),
            matchesAll: found.dropped.length === 0 || exact.has(id),
            runtimeMinutes: movie.runtimeMinutes,
            fsk: movie.germany?.fsk ?? null,
            tags: toThemeDtos(
              (movie.themes ?? []).filter((theme) => tagIds.has(theme.id)),
              viewer.language,
            ),
            streamOn:
              providerIds.size > 0
                ? streams.filter((offer) => providerIds.has(offer.providerId))
                : streams.slice(0, GUIDE_MAX_PLATFORMS),
          },
        ];
      }),
    };
  }

  private async guidePage(input: GuideInput, now: Date): Promise<CachedGuidePage> {
    const { page, services, ...answers } = input;
    const key = [
      'guide:tmdb:v2',
      isoDay(now),
      ...(['who', 'mood', 'kind', 'story', 'style', 'length', 'era'] as const).map(
        (question) => answers[question] ?? '-',
      ),
      [...(services ?? [])].sort().join('+') || '-',
      page,
    ].join(':');
    const cached = await this.redis.client.get(key).catch(() => null);
    if (cached) return JSON.parse(cached) as CachedGuidePage;

    // Later pages must search the way page 1 did, whatever it had to leave out.
    const first = page > 1 ? await this.guidePage({ ...input, page: 1 }, now) : null;
    const attempts = guideAttempts(input).filter(
      (attempt) => !first || attempt.dropped.length === first.dropped.length,
    );
    let exactIds = first?.exactIds ?? [];
    let value: CachedGuidePage | null = null;
    for (const attempt of attempts) {
      const found = await this.searchGuide(attempt.input, now);
      if (!first && attempt.dropped.length === 0) exactIds = found.movieIds;
      value = { ...found, exactIds: [], dropped: attempt.dropped };
      if ((found.totalResults ?? found.movieIds.length) >= GUIDE_MIN_MATCHES) break;
    }
    if (!value) throw new Error('The guide had nothing to search for');
    if (value.dropped.length > 0) {
      // Whatever matched every answer opens the list, once.
      const others = value.movieIds.filter((id) => !exactIds.includes(id));
      value = { ...value, exactIds, movieIds: first ? others : [...exactIds, ...others] };
    }
    await this.redis.client
      .set(key, JSON.stringify(value), 'EX', SEARCH_CACHE_SECONDS)
      .catch(() => undefined);
    return value;
  }

  private async searchGuide(
    input: GuideInput,
    now: Date,
  ): Promise<Omit<CachedGuidePage, 'dropped' | 'exactIds'>> {
    const kinds = guideDiscoverParams(input, now, GUIDE_VOTE_TIERS[0].minVotes).length;
    // One kind pages through TMDB's list; several share one pool made of each kind's best.
    const search = { ...input, page: kinds > 1 ? 1 : input.page };
    let responses: Array<TmdbPage<TmdbMovieSummary>> = [];
    for (const { minVotes, enough } of GUIDE_VOTE_TIERS) {
      responses = await Promise.all(
        guideDiscoverParams(search, now, minVotes).map((params) => this.tmdb.discover(params)),
      );
      if (responses.reduce((sum, response) => sum + response.total_results, 0) >= enough) break;
    }
    const pool = interleave(responses.map((response) => response.results));
    const slice =
      kinds > 1
        ? pool.slice((input.page - 1) * GUIDE_PAGE_SIZE, input.page * GUIDE_PAGE_SIZE)
        : pool;
    const ids = await this.repository.upsertFromTmdbSummaries(slice, now);
    await this.cache.invalidate(ids);
    const movies = await this.withDetails([...(await this.cache.getMany(ids)).values()], now);
    const fitting = new Set(
      movies.filter((movie) => fitsGuide(movie, input)).map((movie) => movie.id),
    );
    const movieIds = ids.filter((id) => fitting.has(id));
    const totalPages =
      kinds > 1
        ? Math.ceil(pool.length / GUIDE_PAGE_SIZE)
        : Math.min(responses[0]!.total_pages, MAX_PAGES);
    return {
      movieIds,
      totalPages,
      // On a single page the exact number is known; otherwise TMDB's count is close enough.
      totalResults:
        totalPages <= 1 ? movieIds.length : kinds > 1 ? null : responses[0]!.total_results,
    };
  }

  /** Fetches TMDB details for the movies that lack them, so length, FSK and offers can be checked. */
  private async withDetails(movies: readonly CachedMovie[], now: Date): Promise<CachedMovie[]> {
    const result = [...movies];
    const missing = result.flatMap((movie, index) =>
      movie.detailsFetchedAt && movie.germany && movie.themes && movie.germanFetchedAt
        ? []
        : [index],
    );
    const worker = async () => {
      for (let index = missing.shift(); index !== undefined; index = missing.shift()) {
        const movie = result[index]!;
        result[index] = (await this.importDetails(movie.tmdbId, movie, now)) ?? movie;
      }
    };
    await Promise.all(Array.from({ length: GUIDE_DETAILS_CONCURRENCY }, worker));
    return result;
  }

  private async discoverTmdb(input: DiscoverMoviesInput, now: Date): Promise<CachedDiscover> {
    const params = discoverParams(input, now);
    const key = [
      'discover:tmdb:v4',
      input.genre ?? '-',
      input.decade ?? '-',
      input.keyword ?? '-',
      input.sort,
      input.page,
      params.releasedBefore,
    ].join(':');
    const cached = await this.redis.client.get(key).catch(() => null);
    if (cached) {
      const parsed = JSON.parse(cached) as CachedDiscover;
      const present = await this.cache.getMany(parsed.movieIds);
      if (present.size === parsed.movieIds.length) return parsed;
    }
    let response = await this.tmdb.discover(params);
    for (const minVotes of lowerVoteTiers(input, params.minVotes)) {
      if (response.total_results >= SHORT_LIST) break;
      response = await this.tmdb.discover({ ...params, minVotes });
    }
    const movieIds = await this.repository.upsertFromTmdbSummaries(response.results, now);
    await this.cache.invalidate(movieIds);
    const result: CachedDiscover = {
      totalPages: Math.min(response.total_pages, MAX_PAGES),
      totalResults: response.total_results,
      movieIds,
    };
    await this.redis.client
      .set(key, JSON.stringify(result), 'EX', SEARCH_CACHE_SECONDS)
      .catch(() => undefined);
    return result;
  }

  /** Queues missing ratings in the background; returns how many titles had something queued. */
  private async prefetch(movies: readonly CachedMovie[], now: Date): Promise<number> {
    let requested = 0;
    for (const movie of movies) {
      const providers = await this.ingestion.ensureRatings(movie, 'catalog', now).catch((error) => {
        this.logger.debug(
          { movieId: movie.id, err: errorMessage(error) },
          'Prefetch enqueue failed',
        );
        return [];
      });
      if (providers.length > 0) requested += 1;
    }
    return requested;
  }
}
