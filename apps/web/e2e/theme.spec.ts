import { expect, test } from '@playwright/test';
import { defaultHandlers, mockTrpc } from './trpc-mock';

const DAY_PANEL = 'rgb(217, 221, 214)';
const NIGHT_PANEL = 'rgb(18, 22, 29)';

test.describe('day and night mode', () => {
  test('the header button switches the whole page and the choice survives a reload', async ({
    page,
  }) => {
    await mockTrpc(page, defaultHandlers);
    await page.goto('/');
    const html = page.locator('html');
    const toggle = page.getByRole('button', { name: 'Switch to night mode' });

    await expect(html).toHaveAttribute('data-theme', 'day');
    await expect(html).toHaveCSS('background-color', DAY_PANEL);

    await toggle.click();
    await expect(html).toHaveAttribute('data-theme', 'night');
    await expect(html).toHaveCSS('background-color', NIGHT_PANEL);
    await expect(page.getByRole('button', { name: 'Switch to day mode' })).toBeVisible();

    // Night is applied by the inline script before the app's own code runs: no flash of day.
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        (window as unknown as { themeAtDomReady: string }).themeAtDomReady =
          document.documentElement.dataset['theme'] ?? '';
      });
    });
    await page.reload();
    expect(
      await page.evaluate(() => (window as unknown as { themeAtDomReady: string }).themeAtDomReady),
    ).toBe('night');
    await expect(html).toHaveCSS('background-color', NIGHT_PANEL);

    await page.getByRole('button', { name: 'Switch to day mode' }).click();
    await expect(html).toHaveCSS('background-color', DAY_PANEL);
  });

  test('a device in dark mode starts in night mode', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await mockTrpc(page, defaultHandlers);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
    await expect(page.getByRole('button', { name: 'Switch to day mode' })).toBeVisible();
  });
});
