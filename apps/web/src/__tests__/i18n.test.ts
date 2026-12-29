import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectLanguage, languageHref } from '@/lib/i18n';
import { de } from '@/lib/messages.de';
import { en } from '@/lib/messages.en';

/** Loads the language-dependent modules again as a German browser would. */
async function inGerman() {
  vi.resetModules();
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('de-DE');
  return { ...(await import('@/lib/format')), ...(await import('@/lib/labels')) };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('language', () => {
  it('follows the link, then the earlier choice, then the browser', () => {
    expect(detectLanguage('?lang=de', 'en', 'en-US')).toBe('de');
    expect(detectLanguage('', 'en', 'de-DE')).toBe('en');
    expect(detectLanguage('?lang=fr', null, 'de-AT')).toBe('de');
    expect(detectLanguage('', 'xx', 'fr-FR')).toBe('en');
  });

  it('links to the same page in the other language', () => {
    expect(languageHref('/guide?who=kids&mood=any', 'de')).toBe('/guide?who=kids&mood=any&lang=de');
    expect(languageHref('/movie/550#trailer', 'en')).toBe('/movie/550?lang=en#trailer');
  });

  it('has a German text wherever there is an English one', () => {
    const same: string[] = [];
    const walk = (a: Record<string, unknown>, b: Record<string, unknown>, path = '') => {
      for (const key of Object.keys(a)) {
        const [x, y] = [a[key], b[key]];
        expect(typeof y, path + key).toBe(typeof x);
        if (typeof x === 'string' && x === y) same.push(path + key);
        if (x && typeof x === 'object')
          walk(x as Record<string, unknown>, y as Record<string, unknown>, `${path}${key}.`);
      }
    };
    walk(en, de);
    // Words German shares with English.
    expect(same.sort()).toEqual([
      'header.genres',
      'movie.trailer',
      'signin.name',
      'sources.details',
    ]);
  });
});

describe('in German', () => {
  it('writes numbers the German way', async () => {
    const { formatRaw, formatPercent, formatWeight, formatVotes, relativeTime } = await inGerman();
    expect(formatRaw('7.8/10')).toBe('7,8/10');
    expect(formatRaw('91%')).toBe('91\u00a0%');
    expect(formatPercent(0.2)).toBe('20\u00a0%');
    expect(formatWeight(1.5)).toBe('×1,5');
    expect(formatVotes(1)).toBe('1 Stimme');
    expect(relativeTime(new Date(Date.now() - 3 * 3600_000).toISOString())).toBe('vor 3 Std.');
  });

  it('translates genres, roles, awards, guide answers and server messages', async () => {
    const labels = await inGerman();
    expect(labels.genreName('Romance')).toBe('Liebesfilm');
    expect(labels.genreList()[0]!.name).toBe('Abenteuer');
    expect(labels.departmentName('Directing')).toBe('Regie');
    expect(labels.writingJob('Screenplay')).toBeUndefined();
    expect(labels.writingJob('Novel')).toBe('Roman');
    const awards = { wins: 1, nominations: 1, text: '' };
    expect(labels.awardHeadline({ ...awards, headline: 'Won 4 Oscars', headlineWon: true })).toBe(
      '4 Oscars gewonnen',
    );
    expect(
      labels.awardHeadline({ ...awards, headline: 'Nominated for 1 Oscar', headlineWon: false }),
    ).toBe('Für 1 Oscar nominiert');
    expect(labels.guideOptionText('kind', { slug: 'heist', label: 'Heist' }).label).toBe('Raubzug');
    expect(labels.serverMessage('Use at least 6 characters')).toBe(
      'Verwende mindestens 6 Zeichen.',
    );
    expect(labels.serverMessage('Something new')).toBe(null);
  });

  it('has a German text for every guide answer', async () => {
    const { guideOptionText } = await inGerman();
    const shared = await import('@ratemix/shared');
    const all = [
      ['who', shared.GUIDE_AUDIENCES],
      ['mood', shared.GUIDE_MOODS],
      ['kind', shared.GUIDE_MOODS.flatMap((mood) => [...mood.kinds])],
      ['story', shared.GUIDE_STORIES],
      ['style', shared.GUIDE_STYLES],
      ['length', shared.GUIDE_LENGTHS],
      ['era', shared.GUIDE_ERAS],
    ] as const;
    for (const [question, options] of all) {
      for (const option of options) {
        // The original object comes back when there is no translation.
        expect(guideOptionText(question, option), `${question}: ${option.slug}`).not.toBe(option);
      }
    }
  });
});
