import { type Page, expect, test } from '@playwright/test';
import { defaultHandlers, fixtureMovie, mockTrpc } from './trpc-mock';

const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const answer = (page: Page, name: string | RegExp) =>
  page.getByTestId('guide-question').getByRole('button', { name }).click();

/** Records what the page asks the API for. */
async function openWithRecorder(page: Page, handlers = defaultHandlers) {
  const requests: unknown[] = [];
  await mockTrpc(page, {
    ...handlers,
    'movies.guide': (input) => {
      requests.push(input);
      return handlers['movies.guide']!(input);
    },
  });
  return requests;
}

test.describe('movie guide', () => {
  test('leads an adult from the home page through six questions to movies', async ({ page }) => {
    const requests = await openWithRecorder(page);
    await page.goto('/');
    await page.getByTestId('guide-banner').getByRole('link', { name: 'Find a movie' }).click();

    await expect(heading(page)).toHaveText('Who is watching?');
    await answer(page, /Only adults/);
    await expect(heading(page)).toHaveText('What are you in the mood for?');
    await expect(heading(page)).toBeFocused();
    await expect(page.getByTestId('guide-progress')).toHaveText('Question 2 of 6');
    await answer(page, /^Think/);
    await answer(page, /^Time twists/);
    await answer(page, /Up to 2h15/);
    await answer(page, 'Any year');
    await expect(heading(page)).toHaveText('Where can you watch?');
    await expect(page.getByRole('button', { name: 'Show my movies' })).toBeDisabled();
    await answer(page, 'Netflix');
    await answer(page, 'Prime Video');
    expect(requests).toEqual([]);
    await page.getByRole('button', { name: 'Show my movies' }).click();

    await expect(heading(page)).toHaveText('Movies for you');
    const card = page.getByTestId('guide-grid').getByRole('listitem').first();
    await expect(card).toContainText('Harbor Lights');
    await expect(card).toContainText('1h58 · FSK 12');
    await expect(card).toContainText('lighthouse');
    await expect(card.getByRole('img', { name: 'Netflix' })).toBeVisible();
    // Skipped questions aren't sent.
    expect(requests).toEqual([
      {
        who: 'adults',
        mood: 'think',
        kind: 'time-twists',
        length: 'medium',
        services: ['netflix', 'prime'],
        page: 1,
      },
    ]);
  });

  test('asks children four simpler questions and never offers them scary moods', async ({
    page,
  }) => {
    const requests = await openWithRecorder(page);
    await page.goto('/');
    await page.getByTestId('open-guide').click();
    await answer(page, /Kids 6 to 11/);
    await expect(heading(page)).toHaveText('What kind of story?');
    await expect(page.getByTestId('guide-progress')).toHaveText('Question 2 of 4');
    await answer(page, /^Animals/);
    await answer(page, 'Real actors');
    await answer(page, 'Anywhere');
    await expect(heading(page)).toHaveText('Movies for you');
    // The heading shows while the movies are still loading, so wait for the request itself.
    await expect
      .poll(() => requests)
      .toEqual([{ who: 'kids', story: 'animals', style: 'real', page: 1 }]);

    await page.goto('/guide?who=teens');
    await expect(page.getByRole('button', { name: /^Laugh/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Be scared/ })).toHaveCount(0);
    // A link can't get around it either: the unfitting answer is asked again.
    await page.goto('/guide?who=teens&mood=scared&kind=ghosts&length=any&era=any&services=any');
    await expect(heading(page)).toHaveText('What are you in the mood for?');
  });

  test('changes one answer and keeps the rest; Back undoes a step', async ({ page }) => {
    const requests = await openWithRecorder(page);
    await page.goto('/guide?who=adults&mood=think&kind=any&length=short&era=new&services=netflix');
    await expect(heading(page)).toHaveText('Movies for you');
    await page
      .getByTestId('guide-answers')
      .getByRole('button', { name: /^Years/ })
      .click();
    await expect(heading(page)).toHaveText('New or old?');
    await answer(page, 'Before 2000');
    await expect(heading(page)).toHaveText('Movies for you');
    await expect
      .poll(() => requests.at(-1))
      .toMatchObject({ mood: 'think', era: 'classic', length: 'short' });

    // Another mood has other kinds, so only that question comes back.
    await page.getByTestId('guide-answers').getByRole('button', { name: /^Mood/ }).click();
    await answer(page, /^Escape/);
    await expect(heading(page)).toHaveText('Movies for you');
    await page.goto('/guide?who=adults&mood=think&kind=ai-robots&services=any');
    await expect(heading(page)).toHaveText('How much time do you have?');
    await page.getByTestId('guide-answers').getByRole('button', { name: /^Mood/ }).click();
    await answer(page, /^Escape/);
    await expect(heading(page)).toHaveText('What kind?');
    await page.goBack();
    await expect(heading(page)).toHaveText('What are you in the mood for?');
  });

  test('orders movies by the visitor’s score, full matches first, and says what it left out', async ({
    page,
  }) => {
    const entry = (tmdbId: number, title: string, score: number, matchesAll: boolean) => ({
      movie: {
        ...fixtureMovie,
        tmdbId,
        title,
        ratings: [{ ...fixtureMovie.ratings[0]!, normalizedValue: score }],
      },
      matchesAll,
      runtimeMinutes: null,
      fsk: null,
      tags: [],
      streamOn: [],
    });
    await mockTrpc(page, {
      ...defaultHandlers,
      'movies.guide': () => ({
        movies: [
          entry(1, 'Exact Low', 50, true),
          entry(2, 'Exact High', 60, true),
          entry(3, 'Wider Low', 70, false),
          entry(4, 'Wider High', 90, false),
        ],
        page: 1,
        totalPages: 1,
        totalResults: 4,
        dropped: ['era', 'length'],
      }),
    });
    await page.goto('/guide?who=adults&mood=any&length=short&era=new&services=wow');
    await expect(page.getByTestId('guide-dropped')).toHaveText(
      'Only 2 movies match every answer. They come first, followed by movies from other years or of other lengths.',
    );
    const titles = await page.getByTestId('guide-grid').getByRole('link').allInnerTexts();
    expect(titles.map((text) => /(Exact|Wider) (Low|High)/.exec(text)![0])).toEqual([
      'Exact High',
      'Exact Low',
      'Wider High',
      'Wider Low',
    ]);
  });

  test('explains an empty list and recovers from an error', async ({ page }) => {
    const { 'movies.guide': _guide, ...handlers } = defaultHandlers;
    await mockTrpc(page, handlers);
    await page.goto('/guide?who=little-kids&story=songs&style=any&services=apple');
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible({ timeout: 15_000 });
    handlers['movies.guide'] = () => ({
      movies: [],
      page: 1,
      totalPages: 0,
      totalResults: 0,
      dropped: [],
    });
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByTestId('guide-results')).toContainText('No movies fit these answers.');
  });
});
