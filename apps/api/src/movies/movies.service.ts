import { Injectable, Logger } from '@nestjs/common';
import {
  type DiscoverMoviesInput,
  type MovieByTmdbIdInput,
  type MovieDetailDto,
  type MovieDiscoverDto,
  type MovieListDto,
  type MovieSearchDto,
  type SearchMoviesInput,
  findGenre,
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
import { TmdbClient } from '../sources/tmdb/tmdb.client';
import type { MoviesApi, Viewer } from '../trpc/deps';
import { discoverParams } from './discover-params';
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
    const definitions = await this.sources.definitions();
    const base = {
      genre: genre?.slug ?? null,
      decade: input.decade ?? null,
      sort: input.sort,
      page: input.page,
    };

    if (this.tmdb.isConfigured()) {
      try {
        const found = await this.discoverTmdb(input, now);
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

  private async discoverTmdb(input: DiscoverMoviesInput, now: Date): Promise<CachedDiscover> {
    const params = discoverParams(input, now);
    const key = [
      'discover:tmdb:v1',
      input.genre ?? '-',
      input.decade ?? '-',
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
