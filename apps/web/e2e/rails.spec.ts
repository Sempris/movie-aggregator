import { expect, test, type Locator, type Page } from '@playwright/test';
import { defaultHandlers, fixtureMovie, mockTrpc } from './trpc-mock';

const manyMovies = Array.from({ length: 20 }, (_, index) => ({
  ...fixtureMovie,
  tmdbId: 2000 + index,
  title: `Rail Movie ${index + 1}`,
}));

async function openHome(page: Page) {
  await mockTrpc(page, {
    ...defaultHandlers,
    'movies.trending': () => ({ movies: manyMovies, syncedAt: new Date().toISOString() }),
    'movies.popular': () => ({ movies: manyMovies.slice(0, 2), syncedAt: null }),
  });
  await page.goto('/');
  const trending = page.getByRole('region', { name: 'Trending today' });
  const popular = page.getByRole('region', { name: 'Popular' });
  // Cards show the title with its year, e.g. "Rail Movie 1 (2026)".
  await expect(trending.getByText('Rail Movie 1 (')).toBeVisible();
  await expect(popular.getByText('Rail Movie 2 (')).toBeVisible();
  return { trending, popular };
}

/** Resolves once the rail's smooth scroll has come to rest. */
async function scrollSettled(track: Locator) {
  await track.evaluate(
    (el) =>
      new Promise<void>((resolve) => {
        let last = -1;
        const check = () => {
          if (el.scrollLeft === last) resolve();
          else {
            last = el.scrollLeft;
            setTimeout(check, 120);
          }
        };
        setTimeout(check, 120);
      }),
  );
}

/** Activates an arrow until it disappears, letting each scroll finish first. */
async function pressUntilGone(arrow: Locator, track: Locator, press: () => Promise<void>) {
  for (let step = 0; step < 30 && (await arrow.count()) > 0; step += 1) {
    await press();
    await scrollSettled(track);
  }
}

test.describe('movie rails', () => {
  test('arrows appear only where the rail can scroll', async ({ page }) => {
    const { trending, popular } = await openHome(page);
    const left = trending.getByRole('button', { name: 'Scroll Trending today left' });
    const right = trending.getByRole('button', { name: 'Scroll Trending today right' });
    const track = trending.getByTestId('rail-track');

    // Start of the list: nothing to the left.
    await expect(right).toBeVisible();
    await expect(left).toHaveCount(0);
    // A short list doesn't scroll at all.
    await expect(popular.getByRole('button')).toHaveCount(0);
    // The native scrollbar is hidden.
    await expect(track).toHaveCSS('scrollbar-width', 'none');

    await right.click();
    await expect(left).toBeVisible();
    await expect.poll(() => track.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);

    // Keep going to the end: the right arrow disappears.
    await pressUntilGone(right, track, () => right.click());
    await expect(right).toHaveCount(0);
    await expect(left).toBeVisible();

    // And back to the start: the left arrow disappears again.
    await pressUntilGone(left, track, () => left.click());
    await expect(left).toHaveCount(0);
    await expect(right).toBeVisible();
  });

  test('keyboard focus moves to the other arrow when the focused one disappears', async ({
    page,
  }) => {
    const { trending } = await openHome(page);
    const left = trending.getByRole('button', { name: 'Scroll Trending today left' });
    const right = trending.getByRole('button', { name: 'Scroll Trending today right' });

    await right.focus();
    await pressUntilGone(right, trending.getByTestId('rail-track'), () =>
      page.keyboard.press('Enter'),
    );
    await expect(right).toHaveCount(0);
    await expect(left).toBeFocused();
  });
});
