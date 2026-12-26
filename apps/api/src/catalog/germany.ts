import { type FskRating, isFskRating } from '@ratemix/shared';

/**
 * What a movie page shows for Germany, as stored in movies.germany (JSON): the FSK age rating
 * and where to watch, both from TMDB (which gets the offers from JustWatch).
 */
export interface StoredWatchOffer {
  /** TMDB watch-provider ID. */
  id: number;
  name: string;
  logoPath: string | null;
}

export interface StoredGermany {
  fsk: FskRating | null;
  /** TMDB's page listing every offer for the title in Germany. */
  link: string | null;
  /** Each list is in TMDB's display order (most-used platforms first). */
  stream: StoredWatchOffer[];
  free: StoredWatchOffer[];
  rentOrBuy: StoredWatchOffer[];
}

export const MAX_OFFERS = 12;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function offers(value: unknown): StoredWatchOffer[] {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((entry) =>
      isRecord(entry) && typeof entry['id'] === 'number' && typeof entry['name'] === 'string'
        ? [
            {
              id: entry['id'],
              name: entry['name'],
              logoPath: typeof entry['logoPath'] === 'string' ? entry['logoPath'] : null,
            },
          ]
        : [],
    )
    .slice(0, MAX_OFFERS);
}

/** TMDB's watch pages are the only links kept from its payload. */
export function isTmdbWatchLink(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('https://www.themoviedb.org/');
}

/** Reads movies.germany defensively; null means "not fetched yet". */
export function parseStoredGermany(value: unknown): StoredGermany | null {
  if (!isRecord(value)) return null;
  return {
    fsk: isFskRating(value['fsk']) ? value['fsk'] : null,
    link: isTmdbWatchLink(value['link']) ? value['link'] : null,
    stream: offers(value['stream']),
    free: offers(value['free']),
    rentOrBuy: offers(value['rentOrBuy']),
  };
}
