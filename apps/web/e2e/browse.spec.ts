import { expect, test, type Page } from '@playwright/test';
import { GENRES } from '@ratemix/shared';
import { defaultHandlers, fixtureMovie, mockTrpc } from './trpc-mock';

interface DiscoverInput {
  genre?: string;
  decade?: number;
  keyword?: number;
  person?: number;
  role?: string;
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
      const label = input.genre ?? String(input.decade ?? input.keyword ?? input.person);
      return {
        genre: input.genre ?? null,
        decade: input.decade ?? null,
        theme: input.keyword ? { tmdbId: input.keyword, name: 'lighthouse' } : null,
        person: input.person
          ? {
              tmdbId: input.person,
              name: 'Mara Quinn',
              knownFor: 'Acting',
              photoUrl: null,
              url: `https://www.themoviedb.org/person/${input.person}`,
              roles: [
                { slug: 'acting', label: 'Acting', count: 40 },
                { slug: 'directing', label: 'Directing', count: 3 },
              ],
              role: input.role ?? 'acting',
            }
          : null,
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

  test('a genre and a decade combine, in either order, and each can be removed', async ({
    page,
  }) => {
    const requests = await mockBrowsing(page);
    await page.goto('/genres/horror?sort=popular');
    const genres = page.getByRole('list', { name: 'Genres' });
    const decades = page.getByRole('list', { name: 'Decades' });
    const title = page.getByTestId('browse-title');

    // Adding a decade keeps the genre and the sorting.
    await decades.getByRole('link', { name: '1980s' }).click();
    await expect(page).toHaveURL(/\/genres\/horror\/1980s\?sort=popular$/);
    await expect(title).toHaveText('1980s Horror');
    await expect(page.getByTestId('browse-grid').getByRole('listitem')).toHaveCount(20);
    await expect
      .poll(() => requests.at(-1))
      .toEqual({ genre: 'horror', decade: 1980, sort: 'popular', page: 1 });
    const horror = genres.getByRole('link', { name: 'Horror (remove filter)' });
    const eighties = decades.getByRole('link', { name: '1980s (remove filter)' });
    await expect(horror).toHaveAttribute('aria-current', 'true');
    await expect(eighties).toHaveAttribute('aria-current', 'true');

    // The rows scroll by themselves; the page never becomes wider than the screen.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);

    // More pages and the sort buttons stay inside the combined list.
    await page.getByRole('button', { name: 'Load more' }).click();
    await expect
      .poll(() => requests.at(-1))
      .toEqual({ genre: 'horror', decade: 1980, sort: 'popular', page: 2 });
    await page.getByRole('button', { name: 'Top rated' }).click();
    await expect(page).toHaveURL(/\/genres\/horror\/1980s$/);

    // Another genre replaces the first one and keeps the decade.
    await genres.getByRole('link', { name: 'Western' }).click();
    await expect(page).toHaveURL(/\/genres\/western\/1980s$/);
    await expect(title).toHaveText('1980s Western');

    // Removing the genre leaves the decade; a genre picked there combines again.
    await genres.getByRole('link', { name: 'Western (remove filter)' }).click();
    await expect(page).toHaveURL(/\/decades\/1980s$/);
    await expect(title).toHaveText('The 1980s');
    await genres.getByRole('link', { name: 'Comedy' }).click();
    await expect(page).toHaveURL(/\/genres\/comedy\/1980s$/);
    await eighties.click();
    await expect(page).toHaveURL(/\/genres\/comedy$/);
    await expect(title).toHaveText('Comedy');
    await expect.poll(() => requests.at(-1)).toEqual({ genre: 'comedy', sort: 'top', page: 1 });
  });

  test('a combination without titles offers the genre and the decade alone', async ({ page }) => {
    await mockTrpc(page, {
      ...defaultHandlers,
      'movies.discover': () => ({
        genre: 'music',
        decade: 1910,
        theme: null,
        person: null,
        sort: 'top',
        page: 1,
        totalPages: 1,
        totalResults: 0,
        origin: 'tmdb',
        results: [],
      }),
    });
    await page.goto('/genres/music/1910s');
    const main = page.getByRole('main');
    await expect(main.getByText('No titles found here yet.')).toBeVisible();
    await expect(main.getByRole('link', { name: 'Music' })).toHaveAttribute(
      'href',
      '/genres/music',
    );
    await expect(main.getByRole('link', { name: 'The 1910s' })).toHaveAttribute(
      'href',
      '/decades/1910s',
    );
  });

  test('unknown genres and decades show a clear message', async ({ page }) => {
    await mockBrowsing(page);
    await page.goto('/genres/tv-movie');
    await expect(page.getByRole('heading', { name: "This list doesn't exist" })).toBeVisible();
    for (const path of ['/decades/1890s', '/genres/horror/1890s', '/genres/tv-movie/1980s']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: "This list doesn't exist" })).toBeVisible();
    }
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

  test('a theme tag on a movie page opens the list of movies with that theme', async ({ page }) => {
    const requests = await mockBrowsing(page);
    await page.goto('/movie/1001');
    await page.getByTestId('themes').getByRole('link', { name: 'lighthouse' }).click();
    await expect(page).toHaveURL(/\/themes\/501\/lighthouse$/);
    await expect(page.getByTestId('browse-title')).toHaveText('Lighthouse');
    await expect(page.getByText('Theme', { exact: true })).toBeVisible();
    await expect(page.getByTestId('browse-grid').getByRole('listitem')).toHaveCount(20);
    expect(requests.at(-1)).toEqual({ keyword: 501, sort: 'top', page: 1 });
  });

  test('an actor or crew name opens the list of their movies, in that role', async ({ page }) => {
    const requests = await mockBrowsing(page);
    await page.goto('/movie/1001');
    await page
      .getByTestId('cast')
      .getByRole('link', { name: /Mara Quinn/ })
      .click();
    await expect(page).toHaveURL(/\/people\/9010\/mara-quinn\?role=acting$/);
    await expect(page.getByTestId('browse-title')).toHaveText('Mara Quinn');
    await expect(page.getByTestId('person-department')).toHaveText('Known for acting');
    await expect(page.getByRole('link', { name: 'View on TMDB' })).toHaveAttribute(
      'href',
      'https://www.themoviedb.org/person/9010',
    );
    expect(requests.at(-1)).toEqual({ person: 9010, role: 'acting', sort: 'top', page: 1 });

    const roles = page.getByTestId('person-roles');
    await expect(roles.getByRole('button')).toHaveText([
      'Acting (40)',
      'Directing (3)',
      'All roles',
    ]);
    await expect(roles.getByRole('button', { name: 'Acting (40)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await roles.getByRole('button', { name: 'All roles' }).click();
    await expect
      .poll(() => requests.at(-1))
      .toEqual({ person: 9010, role: 'all', sort: 'top', page: 1 });

    // A director's name opens their directing work; the sort toggle keeps the role.
    await page.goto('/movie/1001');
    await page.getByTestId('credits').getByRole('link', { name: 'Ada Reyes' }).click();
    await expect(page).toHaveURL(/\/people\/9001\/ada-reyes\?role=directing$/);
    await expect
      .poll(() => requests.at(-1))
      .toEqual({ person: 9001, role: 'directing', sort: 'top', page: 1 });
    await page.getByRole('button', { name: 'Most popular' }).click();
    await expect(page).toHaveURL(/role=directing&sort=popular$/);
    await expect
      .poll(() => requests.at(-1))
      .toEqual({ person: 9001, role: 'directing', sort: 'popular', page: 1 });
  });

  test('an unknown role in the link falls back to the main department', async ({ page }) => {
    const requests = await mockBrowsing(page);
    await page.goto('/people/9010/mara-quinn?role=thanks');
    await expect(page.getByTestId('browse-grid').getByRole('listitem')).toHaveCount(20);
    expect(requests.at(-1)).toEqual({ person: 9010, sort: 'top', page: 1 });
  });

  test('a theme or person TMDB does not know shows a clear message', async ({ page }) => {
    // With no handler the mock answers NOT_FOUND, as the API does for an unknown TMDB ID.
    const { ['movies.discover']: _discover, ...handlers } = defaultHandlers;
    await mockTrpc(page, handlers);
    await page.goto('/people/999999999/nobody');
    await expect(page.getByRole('heading', { name: "This list doesn't exist" })).toBeVisible();
  });
});
