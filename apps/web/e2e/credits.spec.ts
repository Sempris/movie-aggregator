import { expect, test } from '@playwright/test';
import { defaultHandlers, fixtureMovie, mockTrpc } from './trpc-mock';

test.describe('cast, crew and themes', () => {
  test('show under the description: crew, cast, then themes', async ({ page }) => {
    await mockTrpc(page, defaultHandlers);
    await page.goto('/movie/1001');
    const credits = page.getByTestId('credits');
    await expect(credits).toBeVisible();

    // Crew: singular and plural labels, writing roles, rows without people left out.
    const crew = credits.locator('dl');
    await expect(crew.locator('dt')).toHaveText(['Director', 'Writers', 'Music']);
    await expect(crew.locator('dd').nth(1)).toHaveText(
      'Tom Okafor (Screenplay), Lena Moss (Novel)',
    );
    await expect(credits.getByRole('link', { name: 'Ada Reyes' })).toHaveAttribute(
      'href',
      'https://www.themoviedb.org/person/9001',
    );

    // Cast: name, character, initials when there's no photo.
    const cast = page.getByTestId('cast').getByRole('listitem');
    await expect(cast).toHaveCount(2);
    await expect(cast.first()).toContainText('MQ');
    await expect(cast.first()).toContainText('Mara Quinn');
    await expect(cast.first()).toContainText('Harbor Master');
    await expect(cast.nth(1)).toHaveText(/JAJoel Avery/);

    await expect(page.getByTestId('themes').getByRole('listitem')).toHaveText([
      'lighthouse',
      'coming of age',
    ]);

    // Order on the page: description, then cast and crew, then themes.
    const order = await page.evaluate(() => {
      const top = (selector: string) =>
        document.querySelector(selector)!.getBoundingClientRect().top;
      const overview = [...document.querySelectorAll('p')].find((p) =>
        p.textContent?.includes('A fixture film'),
      )!;
      return [
        overview.getBoundingClientRect().top,
        top('[data-testid="credits"]'),
        top('[data-testid="themes"]'),
      ];
    });
    expect(order[0]).toBeLessThan(order[1]!);
    expect(order[1]).toBeLessThan(order[2]!);
  });

  test('titles without credits or themes show neither section', async ({ page }) => {
    await mockTrpc(page, {
      ...defaultHandlers,
      'movies.getById': () => ({ ...fixtureMovie, credits: null, keywords: [] }),
    });
    await page.goto('/movie/1001');
    await expect(page.getByTestId('movie-title')).toHaveText('Harbor Lights');
    await expect(page.getByTestId('credits')).toHaveCount(0);
    await expect(page.getByTestId('themes')).toHaveCount(0);
  });
});
