import type { WatchOfferDto, WatchProvidersDto } from '@ratemix/shared';
import type { StoredGermany, StoredWatchOffer } from '../catalog/germany';
import { tmdbImageUrl } from '../sources/tmdb/tmdb.client';

/**
 * German home pages of the platforms TMDB lists most often, by TMDB watch-provider ID. TMDB's API
 * has no links to a title on each platform, so a logo opens the platform's home page; platforms
 * not listed here open TMDB's overview of where to watch the title.
 *
 * `same` folds a plan into its platform (Netflix with Ads into Netflix), so a platform shows once.
 */
const PLATFORMS: Record<number, { url: string; same?: number }> = {
  8: { url: 'https://www.netflix.com/de/' },
  175: { url: 'https://www.netflix.com/de/', same: 8 },
  1796: { url: 'https://www.netflix.com/de/', same: 8 },
  9: { url: 'https://www.amazon.de/gp/video/storefront' },
  2100: { url: 'https://www.amazon.de/gp/video/storefront', same: 9 },
  613: { url: 'https://www.amazon.de/gp/video/storefront' },
  10: { url: 'https://www.amazon.de/gp/video/storefront' },
  350: { url: 'https://tv.apple.com/de' },
  2: { url: 'https://tv.apple.com/de' },
  337: { url: 'https://www.disneyplus.com/de-de' },
  1899: { url: 'https://www.hbomax.com/' },
  531: { url: 'https://www.paramountplus.com/de/' },
  283: { url: 'https://www.crunchyroll.com/de' },
  192: { url: 'https://www.youtube.com/feed/storefront' },
  188: { url: 'https://www.youtube.com/premium' },
  3: { url: 'https://play.google.com/store/movies' },
  304: { url: 'https://www.joyn.de/' },
  421: { url: 'https://www.joyn.de/', same: 304 },
  30: { url: 'https://www.wowtv.de/' },
  29: { url: 'https://www.sky.de/' },
  130: { url: 'https://www.sky.de/' },
  178: { url: 'https://www.telekom.de/magenta-tv' },
  2412: { url: 'https://www.telekom.de/magenta-tv', same: 178 },
  2750: { url: 'https://plus.rtl.de/' },
  35: { url: 'https://www.rakuten.tv/de' },
  133: { url: 'https://www.videobuster.de/' },
  33: { url: 'https://www.alleskino.de/' },
  11: { url: 'https://mubi.com/de' },
  28: { url: 'https://www.netzkino.de/' },
  219: { url: 'https://www.ardmediathek.de/' },
  537: { url: 'https://www.zdf.de/' },
  234: { url: 'https://www.arte.tv/de/' },
  300: { url: 'https://pluto.tv/de' },
  538: { url: 'https://www.plex.tv/' },
  542: { url: 'https://www.filmfriend.de/' },
  190: { url: 'https://curiositystream.com/' },
};

/** Prime Video channels (Paramount+, MUBI, Arthaus …) are booked on Prime Video. */
const AMAZON_CHANNEL = /amazon channel$/i;
const PRIME_VIDEO = 'https://www.amazon.de/gp/video/storefront';

export function platformUrl(offer: StoredWatchOffer, fallback: string): string {
  return (
    PLATFORMS[offer.id]?.url ?? (AMAZON_CHANNEL.test(offer.name) ? PRIME_VIDEO : null) ?? fallback
  );
}

function toOffers(list: readonly StoredWatchOffer[], fallback: string): WatchOfferDto[] {
  const seen = new Set<number>();
  return list.flatMap((offer) => {
    const platform = PLATFORMS[offer.id]?.same ?? offer.id;
    if (seen.has(platform)) return [];
    seen.add(platform);
    return [
      {
        providerId: offer.id,
        name: offer.name,
        logoUrl: tmdbImageUrl(offer.logoPath, 'w92'),
        url: platformUrl(offer, fallback),
      },
    ];
  });
}

export function toWatchProvidersDto(
  germany: StoredGermany | null | undefined,
  tmdbId: number,
): WatchProvidersDto | null {
  if (!germany) return null;
  const fallback = germany.link ?? `https://www.themoviedb.org/movie/${tmdbId}/watch?locale=DE`;
  return {
    stream: toOffers(germany.stream, fallback),
    free: toOffers(germany.free, fallback),
    rentOrBuy: toOffers(germany.rentOrBuy, fallback),
    overviewUrl: germany.link,
  };
}
