import type { ProviderId, ProviderSyncStatus, SourceId } from '@ratemix/shared';
import type { StoredCredits, StoredTheme } from './credits';
import type { StoredGermany } from './germany';

/** Non-user-specific snapshot of a movie as stored in Redis. Dates are ISO strings. */
export interface CachedMovie {
  id: string;
  tmdbId: number;
  imdbId: string | null;
  title: string;
  originalTitle: string | null;
  overview: string | null;
  releaseDate: string | null;
  releaseYear: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  runtimeMinutes: number | null;
  genres: string[];
  /** Optional: snapshots cached before trailers existed lack them. */
  trailerKey?: string | null;
  trailerName?: string | null;
  /** Optional like the trailer fields; null or missing means "credits not fetched yet". */
  credits?: StoredCredits | null;
  themes?: StoredTheme[] | null;
  /** FSK rating and where to watch; null or missing means "not fetched yet". */
  germany?: StoredGermany | null;
  /** IMDb's awards summary; "" when there are none, null or missing means "not fetched yet". */
  awards?: string | null;
  detailsFetchedAt: string | null;
  ratings: CachedRating[];
  syncs: CachedSync[];
}

export interface CachedRating {
  sourceId: SourceId;
  rawValue: number;
  normalizedValue: number;
  voteCount: number | null;
  fetchedAt: string;
}

export interface CachedSync {
  provider: ProviderId;
  status: ProviderSyncStatus;
  queuedAt: string | null;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
}
