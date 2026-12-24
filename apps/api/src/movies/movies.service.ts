import { Injectable, Logger } from '@nestjs/common';
import {
  type BrowsePersonDto,
  type DiscoverMoviesInput,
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
import { TmdbClient, type TmdbPersonMovieCredit, tmdbImageUrl } from '../sources/tmdb/tmdb.client';
import type { MoviesApi, Viewer } from '../trpc/deps';
import { discoverParams, personRoles, rankPersonMovies } from './discover-params';
import { toDetailDto, toSummaryDto } from './movie-mapper';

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
  async search(input: SearchMoviesInput, _viewer: Viewer): Promise<MovieSearchDto> {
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
          results: ordered.map((movie) => toSummaryDto(movie, definitions, now)),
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
        return movie ? [toSummaryDto(movie, definitions, now)] : [];
      }),
    };
  }

  /**
   * Browsing by genre and/or decade through TMDB's discover endpoint (cached for a few hours),
   * falling back to titles already in Postgres when TMDB is unavailable or not configured.
   */
  async discover(input: DiscoverMoviesInput, _viewer: Viewer): Promise<MovieDiscoverDto> {
    const now = new Date();
    const genre = findGenre(input.genre);
    const [definitions, theme, person] = await Promise.all([
      this.sources.definitions(),
      input.keyword !== undefined ? this.themeInfo(input.keyword) : null,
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
            return movie ? [toSummaryDto(movie, definitions, now)] : [];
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
      return movie ? [toSummaryDto(movie, definitions, now)] : [];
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
    return toDetailDto(movie, definitions, this.registry.configuredMap(), preferences, now);
  }

  trending(): Promise<MovieListDto> {
    return this.list('trending');
  }

  popular(): Promise<MovieListDto> {
    return this.list('popular');
  }

  private async list(list: CatalogList): Promise<MovieListDto> {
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
        return movie ? [toSummaryDto(movie, definitions, now)] : [];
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
    const key = `search:tmdb:v1:${page}:${query.toLowerCase()}`;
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
  private async themeInfo(keywordId: number): Promise<ThemeDto | null> {
    const keyword = await this.cachedLookup(`theme:tmdb:v1:${keywordId}`, () =>
      this.tmdb.getKeyword(keywordId),
    );
    return keyword ? { tmdbId: keyword.id, name: keyword.name } : null;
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
    const key = `person-movies:tmdb:v1:${personId}:${isoDay(now)}`;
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

  private async discoverTmdb(input: DiscoverMoviesInput, now: Date): Promise<CachedDiscover> {
    const params = discoverParams(input, now);
    const key = [
      'discover:tmdb:v2',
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
    const response = await this.tmdb.discover(params);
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
