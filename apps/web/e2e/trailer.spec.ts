import { expect, test } from '@playwright/test';
import { defaultHandlers, fixtureMovie, mockTrpc } from './trpc-mock';

const withTrailer = {
  ...fixtureMovie,
  trailer: {
    name: 'Official Trailer',
    embedUrl: 'https://www.youtube-nocookie.com/embed/dfeUzm6KF4g?autoplay=1&rel=0',
    watchUrl: 'https://www.youtube.com/watch?v=dfeUzm6KF4g',
  },
};

test.describe('trailer', () => {
  test('nothing loads from YouTube until the visitor presses play', async ({ page }) => {
    const googleRequests: string[] = [];
    await page.route(/youtube|ytimg|googlevideo|doubleclick|google\./, async (route) => {
      googleRequests.push(route.request().url());
      await route.fulfill({ status: 200, contentType: 'text/html', body: '<p>player</p>' });
    });
    await mockTrpc(page, { ...defaultHandlers, 'movies.getById': () => withTrailer });
    await page.goto('/movie/1001');

    const trailer = page.getByTestId('trailer');
    await expect(trailer).toBeVisible();
    await expect(page.getByTestId('trailer-frame')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Watch on YouTube' })).toHaveAttribute(
      'href',
      withTrailer.trailer.watchUrl,
    );
    // The link next to "View on TMDB" jumps to the trailer.
    await expect(page.getByRole('link', { name: 'Watch trailer' })).toHaveAttribute(
      'href',
      '#trailer',
    );
    await page.waitForLoadState('networkidle');
    expect(googleRequests).toEqual([]);

    await page.getByRole('button', { name: 'Play trailer' }).click();
    const frame = page.getByTestId('trailer-frame');
    await expect(frame).toHaveAttribute('src', withTrailer.trailer.embedUrl);
    await expect(frame).toHaveAttribute('title', 'Official Trailer: Harbor Lights');
    await expect.poll(() => googleRequests.length).toBeGreaterThan(0);
    expect(googleRequests.every((url) => url.startsWith('https://www.youtube-nocookie.com/'))).toBe(
      true,
    );
  });

  test('titles without a trailer show no trailer section', async ({ page }) => {
    await mockTrpc(page, defaultHandlers);
    await page.goto('/movie/1001');
    await expect(page.getByTestId('movie-title')).toHaveText('Harbor Lights');
    await expect(page.getByTestId('trailer')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Watch trailer' })).toHaveCount(0);
  });
});
