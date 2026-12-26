import {
  GUIDE_AUDIENCES,
  GUIDE_STORIES,
  type GuideInput,
  guideKinds,
  guideMoods,
} from '@ratemix/shared';
import { describe, expect, it } from 'vitest';
import {
  fitsGuide,
  guideAttempts,
  guideDiscoverParams,
  guideTagIds,
  interleave,
} from './guide-query';

const now = new Date('2026-12-26T12:00:00Z');
const ask = (input: Partial<GuideInput>) => guideDiscoverParams({ page: 1, ...input }, now, 1000);

describe('movie guide search', () => {
  it('turns a full set of answers into one TMDB search', () => {
    expect(
      ask({
        who: 'adults',
        mood: 'think',
        kind: 'time-twists',
        length: 'medium',
        era: 'modern',
        services: ['netflix', 'hbo-max'],
      }),
    ).toEqual([
      {
        withoutGenreIds: [10751],
        anyKeywordIds: [4379, 10854, 33465, 243230, 3972, 362567],
        withoutKeywordIds: [9715],
        minRuntimeMinutes: 60,
        maxRuntimeMinutes: 135,
        maxFsk: undefined,
        streamingInGermanyOn: [8, 1796, 1899],
        releasedAfter: '2000-01-01',
        releasedBefore: '2019-12-31',
        sort: 'top',
        minVotes: 1000,
        page: 1,
      },
    ]);
  });

  it('has a search for every kind and story, always with the age limit', () => {
    for (const { slug: who, maxFsk, path } of GUIDE_AUDIENCES) {
      const choices =
        path === 'story'
          ? GUIDE_STORIES.map((story) => ({ story: story.slug }))
          : guideMoods(who).flatMap((mood) =>
              guideKinds(who, mood.slug).map((kind) => ({ mood: mood.slug, kind: kind.slug })),
            );
      for (const choice of [...choices, {}]) {
        const [params, ...more] = ask({ who, ...choice });
        expect(more).toEqual([]);
        expect(params!.maxFsk).toBe(maxFsk ?? undefined);
        if (Object.keys(choice).length > 0) {
          expect(params!.genres ?? params!.anyKeywordIds, JSON.stringify(choice)).toBeDefined();
        }
        if (path === 'story') expect(params!.genres?.ids).toContain(10751);
      }
    }
  });

  it('searches every kind the audience may see when only the mood is known', () => {
    expect(ask({ who: 'adults', mood: 'edge' })).toHaveLength(4);
    const teens = ask({ who: 'teens', mood: 'edge', kind: 'any' });
    expect(teens).toHaveLength(3);
    expect(teens.every((params) => params.maxFsk === '12')).toBe(true);
  });

  it('tells animated films from real actors', () => {
    expect(ask({ who: 'kids', story: 'funny', style: 'animated' })[0]!.genres?.ids).toContain(16);
    expect(ask({ who: 'kids', story: 'funny', style: 'real' })[0]!.withoutGenreIds).toContain(16);
  });

  it('leaves out the least important answers first, never audience, mood or services', () => {
    const input: GuideInput = {
      who: 'teens',
      mood: 'edge',
      kind: 'heist',
      length: 'short',
      era: 'new',
      services: ['wow'],
      page: 1,
    };
    const attempts = guideAttempts(input);
    expect(attempts.map((attempt) => attempt.dropped)).toEqual([
      [],
      ['era'],
      ['era', 'length'],
      ['era', 'length', 'kind'],
    ]);
    expect(attempts.at(-1)!.input).toMatchObject({ who: 'teens', mood: 'edge', services: ['wow'] });
    expect(
      guideAttempts({ who: 'kids', story: 'songs', style: 'real', page: 1 }).map((a) => a.dropped),
    ).toEqual([[], ['style'], ['style', 'story']]);
    // Skipped questions have nothing to leave out.
    expect(guideAttempts({ who: 'adults', mood: 'any', era: 'any', page: 1 })).toHaveLength(1);
  });

  it('has the last word on age limit and length', () => {
    const movie = (fsk: string | null, runtimeMinutes: number | null = 100) => ({
      runtimeMinutes,
      germany: { fsk },
    });
    const teens: GuideInput = { who: 'teens', length: 'short', page: 1 };
    expect(fitsGuide(movie('12'), teens)).toBe(true);
    expect(fitsGuide(movie('6'), teens)).toBe(true);
    expect(fitsGuide(movie('16'), teens)).toBe(false);
    expect(fitsGuide(movie(null), teens)).toBe(false);
    expect(fitsGuide({ runtimeMinutes: 100, germany: null }, teens)).toBe(false);
    expect(fitsGuide(movie('12', 141), teens)).toBe(false);
    expect(fitsGuide(movie('0', 6), { who: 'little-kids', page: 1 })).toBe(false);
    expect(fitsGuide(movie(null, 141), { who: 'adults', page: 1 })).toBe(true);
  });

  it('mixes several kinds by taking turns, each movie once', () => {
    const list = (...ids: number[]) => ids.map((id) => ({ id }));
    expect(interleave([list(1, 2, 3), list(2, 4), []]).map(({ id }) => id)).toEqual([1, 2, 4, 3]);
    expect(guideTagIds({ mood: 'think', kind: 'dark-futures', page: 1 })).toEqual(new Set([4565]));
  });
});
