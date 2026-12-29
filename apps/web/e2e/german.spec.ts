import { expect, test } from '@playwright/test';
import { defaultHandlers, mockTrpc } from './trpc-mock';

test.describe('German version', () => {
  test.describe('with a German browser', () => {
    test.use({ locale: 'de-DE' });

    test('is shown without asking, and movies are requested in German', async ({ page }) => {
      const languages = new Set<string | undefined>();
      page.on('request', (request) => {
        if (request.url().includes('/trpc/')) languages.add(request.headers()['x-language']);
      });
      await mockTrpc(page, defaultHandlers);
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Misch dir deine eigene Filmbewertung',
      );
      await expect(page.locator('html')).toHaveAttribute('lang', 'de');
      await expect(page.getByRole('heading', { name: 'Heute im Trend' })).toBeVisible();
      await page.goto('/movie/1001');
      await expect(page.getByTestId('fsk')).toContainText('Ab 12 Jahren');
      await expect(page.getByTestId('awards-headline')).toHaveText('2 Oscars gewonnen');
      await expect(page.getByTestId('credits').locator('dt')).toHaveText([
        'Regie',
        'Drehbuch',
        'Musik',
      ]);
      expect([...languages]).toEqual(['de']);
    });

    test('the guide asks in German and keeps the same links', async ({ page }) => {
      await mockTrpc(page, defaultHandlers);
      await page.goto('/guide');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wer schaut mit?');
      await page.getByRole('button', { name: /Nur Erwachsene/ }).click();
      await page.getByRole('button', { name: /^Nachdenken/ }).click();
      await expect(page.getByTestId('guide-progress')).toHaveText('Frage 3 von 6');
      await expect(page).toHaveURL(/who=adults&mood=think$/);
    });
  });

  test('can be chosen and stays chosen; the page stays the same', async ({ page }) => {
    await mockTrpc(page, defaultHandlers);
    await page.goto('/movie/1001');
    await expect(page.getByTestId('fsk')).toContainText('Ages 12 and up');
    await page.getByRole('link', { name: 'Auf Deutsch umschalten' }).click();
    await expect(page.getByTestId('fsk')).toContainText('Ab 12 Jahren');
    // The choice is remembered, so the address doesn't need it.
    await expect(page).toHaveURL(/\/movie\/1001$/);
    await page.goto('/signin');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Anmelden');
    await page.getByRole('link', { name: 'Switch to English' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in');
  });
});
