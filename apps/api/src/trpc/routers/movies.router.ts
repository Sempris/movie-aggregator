import {
  discoverMoviesInput,
  guideInput,
  movieByTmdbIdInput,
  searchMoviesInput,
} from '@ratemix/shared';
import type { TrpcContext } from '../context';
import type { MoviesApi, Viewer } from '../deps';
import { publicProcedure, router } from '../trpc';

const viewerOf = (ctx: TrpcContext): Viewer => ({
  userId: ctx.user?.id ?? null,
  language: ctx.language,
});

export function createMoviesRouter(movies: MoviesApi) {
  return router({
    search: publicProcedure
      .input(searchMoviesInput)
      .query(({ input, ctx }) => movies.search(input, viewerOf(ctx))),
    discover: publicProcedure
      .input(discoverMoviesInput)
      .query(({ input, ctx }) => movies.discover(input, viewerOf(ctx))),
    guide: publicProcedure
      .input(guideInput)
      .query(({ input, ctx }) => movies.guide(input, viewerOf(ctx))),
    /** Metadata + every per-source rating + this user's composite score. */
    getById: publicProcedure
      .input(movieByTmdbIdInput)
      .query(({ input, ctx }) => movies.getById(input, viewerOf(ctx))),
    trending: publicProcedure.query(({ ctx }) => movies.trending(viewerOf(ctx))),
    popular: publicProcedure.query(({ ctx }) => movies.popular(viewerOf(ctx))),
  });
}
