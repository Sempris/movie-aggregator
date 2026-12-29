import {
  type BrowseSort,
  PERSON_ROLES,
  type PersonRoleFilter,
  type PersonRoleSlug,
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

/** Themes are narrower than genres; a lower bar keeps niche ones ("lighthouse") from being empty. */
const THEME_TOP_MIN_VOTES = 100;

function topMinVotes(
  genre: GenreDefinition | null,
  decade: number | undefined,
  keyword: number | undefined,
): number {
  if (keyword !== undefined && decade === undefined && !genre) return THEME_TOP_MIN_VOTES;
  if (decade === undefined) return genre?.topMinVotes ?? 1000;
  const byDecade = decadeTopMinVotes(decade);
  // Within one genre a decade's list is much smaller, so the bar halves.
  return genre ? Math.max(10, Math.round(byDecade / 2)) : byDecade;
}

/** Fewer titles than this (two full rows on a wide screen) looks like a broken list. */
export const SHORT_LIST = 12;

/**
 * Lower vote minimums to try while a list is short, strictest first. Some genres have few well-known titles in a
 * decade (1980s documentaries), so a top-rated genre and decade pair lowers its bar step by step
 * until the list isn't short. Every page of a list walks the same steps, so pages stay consistent.
 */
export function lowerVoteTiers(
  input: Pick<DiscoverMoviesInput, 'genre' | 'decade'> & { sort: BrowseSort },
  minVotes: number,
): number[] {
  if (input.sort !== 'top' || !input.genre || input.decade === undefined) return [];
  const tiers: number[] = [];
  for (let next = minVotes; next > 10;) {
    next = Math.max(10, Math.round(next / 4));
    tiers.push(next);
  }
  return tiers;
}

const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Maps a browse request to TMDB /discover/movie parameters. Only released titles are listed
 * (release date up to today), so unreleased films with early hype scores never top a list.
 */
export function discoverParams(
  input: Pick<DiscoverMoviesInput, 'genre' | 'decade' | 'keyword' | 'page'> & { sort: BrowseSort },
  now: Date,
): TmdbDiscoverParams {
  const genre = findGenre(input.genre);
  const today = isoDate(now);
  const decadeEnd = input.decade !== undefined ? `${input.decade + 9}-12-31` : today;
  return {
    genreId: genre?.tmdbId,
    keywordId: input.keyword,
    releasedAfter: input.decade !== undefined ? `${input.decade}-01-01` : undefined,
    releasedBefore: decadeEnd < today ? decadeEnd : today,
    sort: input.sort,
    minVotes:
      input.sort === 'top'
        ? topMinVotes(genre, input.decade, input.keyword)
        : popularMinVotes(input.decade),
    page: input.page,
  };
}

/** Crew credits that aren't work on the film ("Thanks", "Special Thanks", "In Memory Of"). */
const NON_WORK_JOB = /thanks|in memory/i;

/** A person's movies need fewer votes to rank: their filmography is the whole list. */
export const PERSON_TOP_MIN_VOTES = 20;

interface PersonCredit {
  id: number;
  release_date?: string;
  vote_average?: number;
  vote_count?: number;
  popularity?: number;
  job?: string;
  department?: string;
}

/** Released movies per kind of work ("Acting" for cast), each movie counted once per role. */
function creditsByDepartment<T extends PersonCredit>(
  credits: { cast: T[]; crew: T[] },
  now: Date,
): Map<string, Map<number, T>> {
  const today = isoDate(now);
  const released = (credit: T) => Boolean(credit.release_date) && credit.release_date! <= today;
  const byDepartment = new Map<string, Map<number, T>>();
  const add = (department: string, credit: T) => {
    const movies = byDepartment.get(department) ?? new Map<number, T>();
    if (!movies.has(credit.id)) movies.set(credit.id, credit);
    byDepartment.set(department, movies);
  };
  for (const credit of credits.cast) if (released(credit)) add('Acting', credit);
  for (const credit of credits.crew) {
    if (!released(credit) || NON_WORK_JOB.test(credit.job ?? '')) continue;
    add(credit.department ?? 'Crew', credit);
  }
  return byDepartment;
}

/** The roles present in a filmography, in PERSON_ROLES order, with their movie counts. */
export function personRoles<T extends PersonCredit>(
  credits: { cast: T[]; crew: T[] },
  now: Date,
): Array<{ slug: PersonRoleSlug; label: string; count: number }> {
  const byDepartment = creditsByDepartment(credits, now);
  return PERSON_ROLES.flatMap((role) => {
    const count = byDepartment.get(role.department)?.size ?? 0;
    return count > 0 ? [{ slug: role.slug, label: role.label, count }] : [];
  });
}

/**
 * One entry per released movie in the chosen role (or all of them), ranked: "top" by TMDB rating
 * (titles with too few votes last), "popular" by TMDB popularity. "Thanks" credits never count.
 */
export function rankPersonMovies<T extends PersonCredit>(
  credits: { cast: T[]; crew: T[] },
  sort: BrowseSort,
  now: Date,
  role: PersonRoleFilter = 'all',
): T[] {
  const byDepartment = creditsByDepartment(credits, now);
  const department = PERSON_ROLES.find((entry) => entry.slug === role)?.department;
  const byId = new Map<number, T>();
  for (const [name, movies] of byDepartment) {
    if (department && name !== department) continue;
    for (const [id, credit] of movies) if (!byId.has(id)) byId.set(id, credit);
  }
  const movies = [...byId.values()];
  if (sort === 'popular') {
    return movies.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
  }
  // Rated titles first, by rating; the rest (too few votes to rank fairly) after, most-voted first,
  // so the list still has every movie the role counts.
  const rated = movies.filter((movie) => (movie.vote_count ?? 0) >= PERSON_TOP_MIN_VOTES);
  const unrated = movies.filter((movie) => (movie.vote_count ?? 0) < PERSON_TOP_MIN_VOTES);
  return [
    ...rated.sort(
      (a, b) =>
        (b.vote_average ?? 0) - (a.vote_average ?? 0) || (b.vote_count ?? 0) - (a.vote_count ?? 0),
    ),
    ...unrated.sort((a, b) => (b.vote_count ?? 0) - (a.vote_count ?? 0)),
  ];
}
