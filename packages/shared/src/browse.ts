import { z } from 'zod';

/**
 * Browsing by genre and decade. Genre IDs are TMDB's (stable for years). "TV Movie" is left out:
 * it describes a format, not something people browse by.
 */
export interface GenreDefinition {
  /** TMDB genre ID, used for /discover/movie's with_genres. */
  tmdbId: number;
  /** URL segment: /genres/<slug>. */
  slug: string;
  name: string;
  /**
   * Fewest TMDB votes a title needs to appear in this genre's "top rated" list. Smaller genres
   * (documentaries get far fewer votes) need a lower bar to fill a list.
   */
  topMinVotes: number;
}

export const GENRES: readonly GenreDefinition[] = [
  { tmdbId: 28, slug: 'action', name: 'Action', topMinVotes: 1000 },
  { tmdbId: 12, slug: 'adventure', name: 'Adventure', topMinVotes: 1000 },
  { tmdbId: 16, slug: 'animation', name: 'Animation', topMinVotes: 1000 },
  { tmdbId: 35, slug: 'comedy', name: 'Comedy', topMinVotes: 1000 },
  { tmdbId: 80, slug: 'crime', name: 'Crime', topMinVotes: 1000 },
  { tmdbId: 99, slug: 'documentary', name: 'Documentary', topMinVotes: 200 },
  { tmdbId: 18, slug: 'drama', name: 'Drama', topMinVotes: 1000 },
  { tmdbId: 10751, slug: 'family', name: 'Family', topMinVotes: 1000 },
  { tmdbId: 14, slug: 'fantasy', name: 'Fantasy', topMinVotes: 1000 },
  { tmdbId: 36, slug: 'history', name: 'History', topMinVotes: 1000 },
  { tmdbId: 27, slug: 'horror', name: 'Horror', topMinVotes: 1000 },
  { tmdbId: 10402, slug: 'music', name: 'Music', topMinVotes: 1000 },
  { tmdbId: 9648, slug: 'mystery', name: 'Mystery', topMinVotes: 1000 },
  { tmdbId: 10749, slug: 'romance', name: 'Romance', topMinVotes: 1000 },
  { tmdbId: 878, slug: 'science-fiction', name: 'Science Fiction', topMinVotes: 1000 },
  { tmdbId: 53, slug: 'thriller', name: 'Thriller', topMinVotes: 1000 },
  { tmdbId: 10752, slug: 'war', name: 'War', topMinVotes: 1000 },
  { tmdbId: 37, slug: 'western', name: 'Western', topMinVotes: 1000 },
];

export const GENRE_SLUGS = GENRES.map((genre) => genre.slug) as [string, ...string[]];

export function findGenre(slug: string | null | undefined): GenreDefinition | null {
  return GENRES.find((genre) => genre.slug === slug) ?? null;
}

/** First decade offered for browsing; earlier films are too sparse on TMDB to fill a list. */
export const FIRST_DECADE = 1910;

/** Decade starts from 1910 up to the current decade, e.g. [1910, 1920, ..., 2020]. */
export function decades(now: Date = new Date()): number[] {
  const current = Math.floor(now.getUTCFullYear() / 10) * 10;
  const list: number[] = [];
  for (let start = FIRST_DECADE; start <= current; start += 10) list.push(start);
  return list;
}

export function isDecade(value: number, now: Date = new Date()): boolean {
  return Number.isInteger(value) && value % 10 === 0 && decades(now).includes(value);
}

/** 1980 → "1980s". */
export function decadeLabel(start: number): string {
  return `${start}s`;
}

/**
 * Fewest TMDB votes for a decade's "top rated" list. Older films have far fewer votes on TMDB,
 * so the bar rises with the decade; recent titles need many votes so early hype doesn't top it.
 */
export function decadeTopMinVotes(start: number): number {
  if (start < 1930) return 30;
  if (start < 1950) return 100;
  if (start < 1970) return 300;
  if (start < 2000) return 1000;
  return 2000;
}

export const BROWSE_SORTS = ['top', 'popular'] as const;
export type BrowseSort = (typeof BROWSE_SORTS)[number];

export const discoverMoviesInput = z.object({
  genre: z.enum(GENRE_SLUGS).optional(),
  decade: z
    .number()
    .int()
    .refine((value) => isDecade(value), { message: 'Unknown decade' })
    .optional(),
  sort: z.enum(BROWSE_SORTS).default('top'),
  page: z.number().int().min(1).max(50).default(1),
});

export type DiscoverMoviesInput = z.infer<typeof discoverMoviesInput>;
