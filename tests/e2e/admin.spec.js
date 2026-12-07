import { expect } from '@playwright/test';
import { test } from './fixtures.js';

test('Admin Access opens the protected simulated administration workspace', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-testid^="role-card-"]')).toHaveCount(4);
  await page.getByTestId('admin-access-open').click();
  await expect(page.getByRole('dialog', { name: 'Administrator access' })).toBeVisible();
  await page.getByTestId('admin-demo-code').fill('phase5-e2e-admin-code');
  await page.getByTestId('admin-demo-enter').click();
  await expect(page.getByTestId('admin-overview')).toBeVisible();
  await expect(page.getByText('Simulated prototype data')).toBeVisible();
  await expect(page.getByTestId('admin-user-table')).toHaveCount(0);

  await page.getByTestId('nav-admin-users').click();
  const account = page.getByTestId('admin-user-startup:st-alpha');
  await expect(account).toBeVisible();
  await account.getByTestId('admin-role-startup:st-alpha').selectOption('evaluator');
  await expect(page.getByRole('status')).toContainText('simulated account was updated');
  await expect(page.getByTestId('admin-role-startup:st-alpha')).toHaveValue('evaluator');
  await page.getByTestId('nav-admin-permissions').click();
  await expect(page.getByTestId('admin-permissions-page')).toContainText('Admin permissions are separate');

  await page.getByTestId('switch-role-btn').click();
  await expect(page.locator('[data-testid^="role-card-"]')).toHaveCount(4);
});
