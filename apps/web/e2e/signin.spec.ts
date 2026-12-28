import { expect, test } from '@playwright/test';
import { defaultHandlers, mockTrpc } from './trpc-mock';

test.describe('sign-in form', () => {
  test('shows and hides the password with a checkbox', async ({ page }) => {
    await mockTrpc(page, defaultHandlers);
    await page.goto('/signin');
    const password = page.locator('input[autocomplete="current-password"]');
    const show = page.getByRole('checkbox', { name: 'Show password' });
    await password.fill('abc123');
    await expect(password).toHaveAttribute('type', 'password');
    await show.check();
    await expect(password).toHaveAttribute('type', 'text');
    await expect(password).toHaveValue('abc123');
    await show.uncheck();
    await expect(password).toHaveAttribute('type', 'password');
  });

  test('asks new accounts for at least 6 characters', async ({ page }) => {
    const calls = await mockTrpc(page, defaultHandlers);
    await page.goto('/signin');
    await page.getByRole('button', { name: 'Create an account' }).click();
    await expect(page.getByText('At least 6 characters.')).toBeVisible();
    const password = page.locator('input[autocomplete="new-password"]');
    await page.getByLabel('Email').fill('mara@example.com');
    await password.fill('abc12');
    await page.getByRole('checkbox', { name: 'Show password' }).check();
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('Use at least 6 characters');
    // Submitting hides it again.
    await expect(password).toHaveAttribute('type', 'password');
    expect(calls).not.toContain('auth.register');

    await password.fill('abc123');
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
    await expect.poll(() => calls).toContain('auth.register');
  });
});
