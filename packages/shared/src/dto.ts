import type { RawScoreFormat, ProviderId, SourceId } from './sources';

/** Outcome of the most recent ingestion attempt for one provider and title. */
export type ProviderSyncStatus = 'queued' | 'ok' | 'not_found' | 'skipped' | 'deferred' | 'error';

export type AuthProviderId = 'password' | 'github' | 'google';
export type OAuthProviderId = Exclude<AuthProviderId, 'password'>;

export interface SourceRatingDto {
  sourceId: SourceId;
  rawValue: number;
  rawDisplay: string;
  normalizedValue: number;
  voteCount: number | null;
  fetchedAt: string;
}

export interface ProviderStateDto {
  provider: ProviderId;
  configured: boolean;
  status: ProviderSyncStatus | null;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  message: string | null;
}

export interface MovieSummaryDto {
  id: string;
  tmdbId: number;
  imdbId: string | null;
  title: string;
  releaseYear: number | null;
  posterUrl: string | null;
  ratings: SourceRatingDto[];
  /** True while at least one provider has a fetch queued for this title. */
  ratingsPending: boolean;
}

export interface MovieDetailDto extends MovieSummaryDto {
  originalTitle: string | null;
  overview: string | null;
  backdropUrl: string | null;
  releaseDate: string | null;
  runtimeMinutes: number | null;
  genres: string[];
  providers: ProviderStateDto[];
  /** Composite for the requesting user (server-side preferences, or defaults for guests). */
  compositeScore: { score: number | null; basedOn: SourceId[] };
  links: { tmdb: string; imdb: string | null };
  /** The title's trailer on YouTube, or null when TMDB lists none. */
  trailer: TrailerDto | null;
  /** Key crew and top cast; null until TMDB credits have been fetched for this title. */
  credits: CreditsDto | null;
  /** TMDB keywords ("themes"), e.g. "time travel"; each opens a list of movies with that theme. */
  themes: ThemeDto[];
  /** German age rating (FSK); null when TMDB has none for Germany or hasn't been asked yet. */
  fsk: FskRating | null;
  /** Where to watch in Germany; null until TMDB has been asked for this title. */
  watchDe: WatchProvidersDto | null;
  /** Awards as IMDb lists them (via OMDb); null when there are none. */
  awards: AwardsDto | null;
}

export interface AwardsDto {
  /** The headline award, e.g. "Won 4 Oscars" or "Nominated for 1 Golden Globe". */
  headline: string | null;
  /** Whether the headline award was won or only nominated. */
  headlineWon: boolean;
  /** All wins and (further) nominations; null when IMDb gives no count. */
  wins: number | null;
  nominations: number | null;
  /** IMDb's summary as it came, for text that doesn't follow the usual pattern. */
  text: string;
}

/** FSK age ratings, the German counterpart to MPAA ratings. */
export const FSK_RATINGS = ['0', '6', '12', '16', '18'] as const;
export type FskRating = (typeof FSK_RATINGS)[number];

export function isFskRating(value: unknown): value is FskRating {
  return typeof value === 'string' && (FSK_RATINGS as readonly string[]).includes(value);
}

export interface WatchOfferDto {
  /** TMDB watch-provider ID. */
  providerId: number;
  name: string;
  logoUrl: string | null;
  /**
   * The platform's home page when RateMix knows it, otherwise TMDB's overview of where to watch
   * this title. TMDB's API has no links to the title on each platform.
   */
  url: string;
}

/** Streaming, free and rental offers in one country, as TMDB gets them from JustWatch. */
export interface WatchProvidersDto {
  /** Included with a subscription. */
  stream: WatchOfferDto[];
  /** Free, with or without ads. */
  free: WatchOfferDto[];
  rentOrBuy: WatchOfferDto[];
  /** TMDB's page listing every offer for this title in the country. */
  overviewUrl: string | null;
}

export interface PersonDto {
  tmdbId: number;
  name: string;
  /** The person's page on TMDB. */
  url: string;
}

export interface WriterDto extends PersonDto {
  /** "Screenplay", "Novel", …; "Writer" for a plain writing credit. */
  job: string;
}

export interface CastMemberDto extends PersonDto {
  character: string | null;
  photoUrl: string | null;
}

export interface CreditsDto {
  directors: PersonDto[];
  writers: WriterDto[];
  music: PersonDto[];
  cinematography: PersonDto[];
  cast: CastMemberDto[];
}

export interface TrailerDto {
  name: string;
  /** Privacy-enhanced embed (youtube-nocookie.com); load it only after the visitor asks. */
  embedUrl: string;
  /** The video's page on YouTube. */
  watchUrl: string;
}

export interface MovieListDto {
  movies: MovieSummaryDto[];
  syncedAt: string | null;
}

export interface ThemeDto {
  /** TMDB keyword ID. */
  tmdbId: number;
  name: string;
}

export interface BrowsePersonDto {
  tmdbId: number;
  name: string;
  /** TMDB's main department for them: "Acting", "Directing", "Writing", "Sound" … */
  knownFor: string | null;
  photoUrl: string | null;
  /** Their page on TMDB. */
  url: string;
  /** Kinds of work in their filmography, with how many released movies each. */
  roles: Array<{ slug: string; label: string; count: number }>;
  /** The role this list shows: a slug from `roles`, or "all". */
  role: string;
}

export interface MovieDiscoverDto {
  genre: string | null;
  decade: number | null;
  /** Set when browsing a theme (TMDB keyword). */
  theme: ThemeDto | null;
  /** Set when browsing a person's movies. */
  person: BrowsePersonDto | null;
  sort: 'top' | 'popular';
  page: number;
  totalPages: number;
  totalResults: number;
  results: MovieSummaryDto[];
  /** 'tmdb' for TMDB's catalog, 'local' when falling back to already-ingested titles. */
  origin: 'tmdb' | 'local';
}

export interface MovieSearchDto {
  query: string;
  results: MovieSummaryDto[];
  page: number;
  totalPages: number;
  /** 'tmdb' for live catalog search, 'local' when falling back to already-ingested titles. */
  origin: 'tmdb' | 'local';
}

export interface RatingSourceDto {
  id: SourceId;
  displayName: string;
  provider: ProviderId;
  providerDisplayName: string;
  /** Provider name when the number is second-hand (e.g. "OMDb"), otherwise null. */
  deliveredVia: string | null;
  description: string;
  scaleMin: number;
  scaleMax: number;
  rawFormat: RawScoreFormat;
  defaultWeight: number;
  sortOrder: number;
  /** False when the server has no API key for this source's provider. */
  available: boolean;
}

export interface SourcePreferenceDto {
  sourceId: SourceId;
  enabled: boolean;
  weight: number;
}

export interface PreferencesDto {
  preferences: SourcePreferenceDto[];
  /** False when the account has never saved preferences (defaults are in effect). */
  customized: boolean;
  updatedAt: string | null;
}

export interface UserDto {
  id: string;
  email: string | null;
  displayName: string | null;
  authProvider: AuthProviderId;
}

export interface AuthSessionDto {
  user: UserDto;
  accessToken: string;
  accessTokenExpiresAt: string;
}

export interface SystemStatusDto {
  providers: Record<ProviderId, boolean>;
  oauthProviders: OAuthProviderId[];
  catalogSize: number;
}
