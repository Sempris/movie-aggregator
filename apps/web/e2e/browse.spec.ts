import { expect, test, type Page } from '@playwright/test';
import { GENRES } from '@ratemix/shared';
import { defaultHandlers, fixtureMovie, mockTrpc } from './trpc-mock';

interface DiscoverInput {
  genre?: string;
  decade?: number;
  sort: string;
  page: number;
}

/** Answers movies.discover with 20 distinct titles per page (3 pages) and records each request. */
async function mockBrowsing(page: Page) {
  const requests: DiscoverInput[] = [];
  await mockTrpc(page, {
    ...defaultHandlers,
    'movies.discover': (raw) => {
      const input = raw as DiscoverInput;
      requests.push(input);
      const label = input.genre ?? String(input.decade);
      return {
        genre: input.genre ?? null,
        decade: input.decade ?? null,
        sort: input.sort,
        page: input.page,
        totalPages: 3,
        totalResults: 60,
        origin: 'tmdb',
        results: Array.from({ length: 20 }, (_, index) => ({
          ...fixtureMovie,
          tmdbId: input.page * 100 + index + (input.sort === 'popular' ? 5000 : 0),
          title: `${label} ${input.sort} ${input.page}-${index + 1}`,
        })),
      };
    },
  });
  return requests;
}

test.describe('browsing by genre and decade', () => {
  test('the header lists every genre and decade', async ({ page }) => {
    await mockBrowsing(page);
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Browse movies' });
    const genres = nav.getByRole('list', { name: 'Genres' }).getByRole('link');
    const decades = nav.getByRole('list', { name: 'Decades' }).getByRole('link');
    await expect(genres).toHaveCount(GENRES.length);
    await expect(genres.first()).toHaveText('Action');
    await expect(decades.first()).toHaveText('1910s');
    await expect(decades.last()).toHaveText(`${Math.floor(new Date().getFullYear() / 10) * 10}s`);
  });

  test('a genre link opens its top-rated list, which can be re-sorted and extended', async ({
    page,
  }) => {
    const requests = await mockBrowsing(page);
    await page.goto('/');
    const genres = page.getByRole('list', { name: 'Genres' });
    const horror = genres.getByRole('link', { name: 'Horror', exact: true });
    await horror.scrollIntoViewIfNeeded();
    await horror.click();

    await expect(page).toHaveURL(/\/genres\/horror$/);
    await expect(page.getByTestId('browse-title')).toHaveText('Horror');
    await expect(horror).toHaveAttribute('aria-current', 'page');
    const grid = page.getByTestId('browse-grid');
    await expect(grid.getByRole('listitem')).toHaveCount(20);
    expect(requests.at(-1)).toEqual({ genre: 'horror', sort: 'top', page: 1 });

    await page.getByRole('button', { name: 'Most popular' }).click();
    await expect(page).toHaveURL(/\/genres\/horror\?sort=popular$/);
    await expect(page.getByRole('button', { name: 'Most popular' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(grid.getByText('horror popular 1-1 (')).toBeVisible();
    expect(requests.at(-1)).toEqual({ genre: 'horror', sort: 'popular', page: 1 });

    await page.getByRole('button', { name: 'Load more' }).click();
    await expect(grid.getByRole('listitem')).toHaveCount(40);
    expect(requests.at(-1)).toEqual({ genre: 'horror', sort: 'popular', page: 2 });
    await page.getByRole('button', { name: 'Load more' }).click();
    await expect(grid.getByRole('listitem')).toHaveCount(60);
    // Page 3 of 3: nothing more to load.
    await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0);
  });

  test('a decade link opens that decade', async ({ page }) => {
    const requests = await mockBrowsing(page);
    await page.goto('/');
    const eighties = page
      .getByRole('list', { name: 'Decades' })
      .getByRole('link', { name: '1980s' });
    await eighties.scrollIntoViewIfNeeded();
    await eighties.click();
    await expect(page).toHaveURL(/\/decades\/1980s$/);
    await expect(page.getByTestId('browse-title')).toHaveText('The 1980s');
    await expect(page.getByTestId('browse-grid').getByRole('listitem')).toHaveCount(20);
    expect(requests.at(-1)).toEqual({ decade: 1980, sort: 'top', page: 1 });
  });

  test('unknown genres and decades show a clear message', async ({ page }) => {
    await mockBrowsing(page);
    await page.goto('/genres/tv-movie');
    await expect(page.getByRole('heading', { name: "This list doesn't exist" })).toBeVisible();
    await page.goto('/decades/1890s');
    await expect(page.getByRole('heading', { name: "This list doesn't exist" })).toBeVisible();
  });

  test('the home page shows a random genre between Trending and Popular', async ({ page }) => {
    const requests = await mockBrowsing(page);
    await page.goto('/');
    const rail = page.getByRole('region', { name: /^Top rated in / });
    await expect(rail.getByRole('listitem')).toHaveCount(20);

    const request = requests.find((input) => input.genre !== undefined)!;
    const genre = GENRES.find((entry) => entry.slug === request.genre)!;
    expect(request).toEqual({ genre: genre.slug, sort: 'top', page: 1 });
    await expect(rail.getByRole('heading')).toHaveText(`Top rated in ${genre.name}`);

    // Order on the page: Trending today, the genre row, Popular.
    const headings = await page.locator('main section[aria-label] > div > h2').allTextContents();
    const trendingAt = headings.indexOf('Trending today');
    expect(headings.slice(trendingAt, trendingAt + 3)).toEqual([
      'Trending today',
      `Top rated in ${genre.name}`,
      'Popular',
    ]);

    await rail.getByTestId('rail-more').click();
    await expect(page).toHaveURL(new RegExp(`/genres/${genre.slug}$`));
  });

  test('cards fill in their sources while ratings are fetched, without a reload', async ({
    page,
  }) => {
    let calls = 0;
    await mockTrpc(page, {
      ...defaultHandlers,
      'movies.discover': (raw) => {
        calls += 1;
        const input = raw as DiscoverInput;
        // First answer: only TMDB, the other sources queued. Later answers: all five.
        const fetched = calls > 1;
        return {
          genre: input.genre ?? null,
          decade: input.decade ?? null,
          sort: input.sort,
          page: input.page,
          totalPages: 1,
          totalResults: 1,
          origin: 'tmdb',
          results: [
            {
              ...fixtureMovie,
              ratings: fetched ? fixtureMovie.ratings : fixtureMovie.ratings.slice(0, 1),
              ratingsPending: !fetched,
            },
          ],
        };
      },
    });
    await page.goto('/genres/war');
    const card = page.getByTestId('browse-grid').getByRole('link').first();
    await expect(
      card.getByRole('img', { name: 'Based on 1 of 5 sources you have on' }),
    ).toBeVisible();
    await expect(
      card.getByRole('img', { name: 'Based on 5 of 5 sources you have on' }),
    ).toBeVisible({
      timeout: 10_000,
    });
    // Nothing left to wait for: no further requests.
    const settled = calls;
    await page.waitForTimeout(5000);
    expect(calls).toBe(settled);
  });
});
