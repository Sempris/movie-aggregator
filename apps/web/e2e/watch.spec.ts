import { expect, test } from '@playwright/test';
import { defaultHandlers, fixtureMovie, mockTrpc } from './trpc-mock';

test.describe('FSK rating and where to watch in Germany', () => {
  test('sit under the poster, with platform logos linking out', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await mockTrpc(page, defaultHandlers);
    await page.goto('/movie/1001');

    const fsk = page.getByTestId('fsk');
    await expect(fsk.getByRole('img', { name: 'FSK 12' })).toBeVisible();
    await expect(fsk).toContainText('Ages 12 and up');

    const watch = page.getByTestId('where-to-watch');
    await expect(watch.getByRole('heading', { level: 3 })).toHaveText(['Stream', 'Rent or buy']);
    const netflix = page.getByTestId('watch-stream').getByRole('link', { name: 'Netflix' });
    await expect(netflix).toHaveAttribute('href', 'https://www.netflix.com/de/');
    await expect(netflix).toHaveAttribute('target', '_blank');
    await expect(netflix.locator('img')).toBeVisible();
    // No logo: initials instead.
    await expect(
      page.getByTestId('watch-rent-or-buy').getByRole('link', { name: 'Apple TV Store' }),
    ).toHaveText('AT');
    await expect(watch.getByRole('link', { name: 'All offers on TMDB' })).toHaveAttribute(
      'href',
      'https://www.themoviedb.org/movie/1001/watch?locale=DE',
    );
    await expect(watch.getByRole('link', { name: 'JustWatch' })).toBeVisible();

    // Same column as the poster, below the FSK rating; the title column is to the right.
    const boxes = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      return {
        fsk: box('[data-testid="fsk"]'),
        watch: box('[data-testid="where-to-watch"]'),
        title: box('[data-testid="movie-title"]'),
      };
    });
    expect(boxes.watch.top).toBeGreaterThan(boxes.fsk.bottom - 1);
    expect(boxes.fsk.right).toBeLessThan(boxes.title.left);
  });

  test('on phones they follow the description', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockTrpc(page, defaultHandlers);
    await page.goto('/movie/1001');
    await expect(page.getByTestId('where-to-watch')).toBeVisible();
    const [themes, fsk] = await page.evaluate(() =>
      ['themes', 'fsk'].map(
        (id) => document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect().top,
      ),
    );
    expect(fsk).toBeGreaterThan(themes!);
  });

  test('titles with no German offers say so; no rating, no badge', async ({ page }) => {
    await mockTrpc(page, {
      ...defaultHandlers,
      'movies.getById': () => ({
        ...fixtureMovie,
        fsk: null,
        watchDe: { stream: [], free: [], rentOrBuy: [], overviewUrl: null },
      }),
    });
    await page.goto('/movie/1001');
    await expect(page.getByTestId('where-to-watch')).toContainText(
      'Not available to stream, rent or buy in Germany right now.',
    );
    await expect(page.getByTestId('fsk')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'All offers on TMDB' })).toHaveCount(0);
  });

  test('nothing shows before TMDB has been asked', async ({ page }) => {
    await mockTrpc(page, {
      ...defaultHandlers,
      'movies.getById': () => ({ ...fixtureMovie, fsk: null, watchDe: null }),
    });
    await page.goto('/movie/1001');
    await expect(page.getByTestId('movie-title')).toHaveText('Harbor Lights');
    await expect(page.getByTestId('where-to-watch')).toHaveCount(0);
  });
});
