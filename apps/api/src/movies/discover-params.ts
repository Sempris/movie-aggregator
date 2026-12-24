import {
  type BrowseSort,
  type DiscoverMoviesInput,
  type GenreDefinition,
  decadeTopMinVotes,
  findGenre,
} from '@ratemix/shared';
import type { TmdbDiscoverParams } from '../sources/tmdb/tmdb.client';

/** Most popular lists still skip near-unknown titles; old decades have far fewer votes. */
function popularMinVotes(decade: number | undefined): number {
  return decade !== undefined && decade < 1950 ? 10 : 50;
}

function topMinVotes(genre: GenreDefinition | null, decade: number | undefined): number {
  if (decade === undefined) return genre?.topMinVotes ?? 1000;
  const byDecade = decadeTopMinVotes(decade);
  // Within one genre a decade's list is much smaller, so the bar halves.
  return genre ? Math.max(10, Math.round(byDecade / 2)) : byDecade;
}

const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Maps a browse request to TMDB /discover/movie parameters. Only released titles are listed
 * (release date up to today), so unreleased films with early hype scores never top a list.
 */
export function discoverParams(
  input: Pick<DiscoverMoviesInput, 'genre' | 'decade' | 'page'> & { sort: BrowseSort },
  now: Date,
): TmdbDiscoverParams {
  const genre = findGenre(input.genre);
  const today = isoDate(now);
  const decadeEnd = input.decade !== undefined ? `${input.decade + 9}-12-31` : today;
  return {
    genreId: genre?.tmdbId,
    releasedAfter: input.decade !== undefined ? `${input.decade}-01-01` : undefined,
    releasedBefore: decadeEnd < today ? decadeEnd : today,
    sort: input.sort,
    minVotes:
      input.sort === 'top' ? topMinVotes(genre, input.decade) : popularMinVotes(input.decade),
    page: input.page,
  };
}
