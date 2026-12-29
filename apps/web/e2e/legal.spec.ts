import { expect, test } from '@playwright/test';
import { defaultHandlers, mockTrpc } from './trpc-mock';

test.describe('legal pages', () => {
  test('are one click away on every page, in English and German', async ({ page }) => {
    await mockTrpc(page, defaultHandlers);
    await page.goto('/movie/1001');
    await page
      .getByRole('contentinfo')
      .getByRole('link', { name: /Legal notice/ })
      .click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Legal notice');
    // No operator is configured in tests: the page says so instead of looking complete.
    await expect(page.getByRole('alert')).toContainText("aren't set up on this server yet");

    await page.getByRole('link', { name: 'Deutsch', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Impressum');
    await expect(page.getByTestId('legal-text')).toHaveAttribute('lang', 'de');
    await expect(page.getByTestId('legal-text')).toContainText('§ 5 DDG');

    // The whole site is German now, and stays so on the next page.
    await page.getByRole('contentinfo').getByRole('link', { name: 'Datenschutz' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Datenschutzerklärung');
    // Google Analytics is off in tests, so the policy doesn't mention it.
    await expect(page.getByTestId('legal-text')).not.toContainText('Google Analytics');
    await expect(page.getByTestId('legal-text')).toContainText('YouTube');
  });

  test('open under their German names too', async ({ page }) => {
    await mockTrpc(page, defaultHandlers);
    await page.goto('/datenschutz?lang=de');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Datenschutzerklärung');
    await page.goto('/legal-notice?lang=en');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Legal notice');
  });

  test('the sign-in page links to the privacy policy', async ({ page }) => {
    await mockTrpc(page, defaultHandlers);
    await page.goto('/signin');
    await page.getByRole('main').getByRole('link', { name: 'privacy policy' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy policy');
  });
});
