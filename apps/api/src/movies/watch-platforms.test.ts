import { describe, expect, it } from 'vitest';
import type { StoredGermany } from '../catalog/germany';
import { toWatchProvidersDto } from './watch-platforms';

describe('where to watch in Germany', () => {
  const link = 'https://www.themoviedb.org/movie/218-the-terminator/watch?locale=DE';
  const germany: StoredGermany = {
    fsk: '16',
    link,
    stream: [
      { id: 8, name: 'Netflix', logoPath: '/n.png' },
      { id: 1796, name: 'Netflix Standard with Ads', logoPath: '/na.png' },
      { id: 582, name: 'Paramount+ Amazon Channel', logoPath: null },
      { id: 99999, name: 'Some New Service', logoPath: '/s.png' },
    ],
    free: [],
    rentOrBuy: [{ id: 2, name: 'Apple TV Store', logoPath: '/a.png' }],
  };

  it('links logos to platform home pages, folding plans into their platform', () => {
    expect(toWatchProvidersDto(germany, 218)).toEqual({
      stream: [
        {
          providerId: 8,
          name: 'Netflix',
          logoUrl: 'https://image.tmdb.org/t/p/w92/n.png',
          url: 'https://www.netflix.com/de/',
        },
        {
          providerId: 582,
          name: 'Paramount+ Amazon Channel',
          logoUrl: null,
          url: 'https://www.amazon.de/gp/video/storefront',
        },
        // Unknown platforms open TMDB's overview of where to watch the title.
        {
          providerId: 99999,
          name: 'Some New Service',
          logoUrl: 'https://image.tmdb.org/t/p/w92/s.png',
          url: link,
        },
      ],
      free: [],
      rentOrBuy: [
        {
          providerId: 2,
          name: 'Apple TV Store',
          logoUrl: 'https://image.tmdb.org/t/p/w92/a.png',
          url: 'https://tv.apple.com/de',
        },
      ],
      overviewUrl: link,
    });
  });

  it('is null until fetched, and falls back to the TMDB watch page without a link', () => {
    expect(toWatchProvidersDto(null, 218)).toBe(null);
    expect(toWatchProvidersDto(undefined, 218)).toBe(null);
    const unknown = { ...germany, link: null, rentOrBuy: [], stream: [germany.stream[3]!] };
    expect(toWatchProvidersDto(unknown, 218)?.stream[0]?.url).toBe(
      'https://www.themoviedb.org/movie/218/watch?locale=DE',
    );
  });
});
