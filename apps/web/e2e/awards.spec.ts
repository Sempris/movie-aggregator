import { expect, test } from '@playwright/test';
import { defaultHandlers, fixtureMovie, mockTrpc } from './trpc-mock';

test.describe('awards', () => {
  test('sit right after the description, before cast and crew', async ({ page }) => {
    await mockTrpc(page, defaultHandlers);
    await page.goto('/movie/1001');
    const awards = page.getByTestId('awards');
    await expect(awards.getByTestId('awards-headline')).toHaveText('Won 2 Oscars');
    await expect(awards.getByTestId('awards-totals')).toHaveText('41 wins · 1 nomination in total');

    const [overview, awardsTop, credits] = await page.evaluate(() => {
      const top = (el: Element | null | undefined) => el!.getBoundingClientRect().top;
      const description = [...document.querySelectorAll('p')].find((p) =>
        p.textContent?.includes('A fixture film'),
      );
      return [
        top(description),
        top(document.querySelector('[data-testid="awards"]')),
        top(document.querySelector('[data-testid="credits"]')),
      ];
    });
    expect(overview).toBeLessThan(awardsTop!);
    expect(awardsTop).toBeLessThan(credits!);
  });

  test('totals alone, and unusual text as it came', async ({ page }) => {
    let awards: (typeof fixtureMovie)['awards'] = {
      headline: null,
      headlineWon: false,
      wins: 10,
      nominations: 13,
      text: '10 wins & 13 nominations total',
    };
    await mockTrpc(page, {
      ...defaultHandlers,
      'movies.getById': () => ({ ...fixtureMovie, awards }),
    });
    await page.goto('/movie/1001');
    await expect(page.getByTestId('awards-headline')).toHaveCount(0);
    await expect(page.getByTestId('awards-totals')).toHaveText('10 wins · 13 nominations');

    awards = {
      headline: null,
      headlineWon: false,
      wins: null,
      nominations: null,
      text: 'Special mention at Cannes',
    };
    await page.reload();
    await expect(page.getByTestId('awards')).toContainText('Special mention at Cannes');
  });

  test('no awards, no section', async ({ page }) => {
    await mockTrpc(page, {
      ...defaultHandlers,
      'movies.getById': () => ({ ...fixtureMovie, awards: null }),
    });
    await page.goto('/movie/1001');
    await expect(page.getByTestId('movie-title')).toHaveText('Harbor Lights');
    await expect(page.getByTestId('awards')).toHaveCount(0);
    await expect(page.getByText('Awards', { exact: true })).toHaveCount(0);
  });
});
