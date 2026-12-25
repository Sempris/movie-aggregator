import { describe, expect, it } from 'vitest';
import { toAwardsDto } from './awards';

describe('awards', () => {
  it('splits the headline award from the totals', () => {
    expect(toAwardsDto('Won 4 Oscars. 160 wins & 220 nominations total')).toEqual({
      headline: 'Won 4 Oscars',
      headlineWon: true,
      wins: 160,
      nominations: 220,
      text: 'Won 4 Oscars. 160 wins & 220 nominations total',
    });
    expect(toAwardsDto('Nominated for 1 Oscar. 12 wins & 38 nominations total')).toMatchObject({
      headline: 'Nominated for 1 Oscar',
      headlineWon: false,
      wins: 12,
      nominations: 38,
    });
  });

  it('handles summaries with only totals, only one count or only a headline', () => {
    expect(toAwardsDto('10 wins & 13 nominations total')).toMatchObject({
      headline: null,
      wins: 10,
      nominations: 13,
    });
    expect(toAwardsDto('1 win total')).toMatchObject({ wins: 1, nominations: null });
    expect(toAwardsDto('2 nominations total')).toMatchObject({ wins: null, nominations: 2 });
    expect(toAwardsDto('Won 2 Primetime Emmys.')).toMatchObject({
      headline: 'Won 2 Primetime Emmys',
      headlineWon: true,
      wins: null,
      nominations: null,
    });
  });

  it('keeps unusual text as it is, and shows nothing without awards', () => {
    expect(toAwardsDto('Special mention at Cannes')).toMatchObject({
      headline: null,
      wins: null,
      nominations: null,
      text: 'Special mention at Cannes',
    });
    expect(toAwardsDto(null)).toBe(null);
    expect(toAwardsDto(undefined)).toBe(null);
    expect(toAwardsDto('N/A')).toBe(null);
    expect(toAwardsDto('  ')).toBe(null);
  });
});
