import { expect } from '@playwright/test';
import { test } from './fixtures.js';

test('captures centered welcome layout at reference desktop size', async ({ page }) => {
  await page.setViewportSize({ width: 1365, height: 596 });
  await page.goto('/');
  await page.getByTestId('officer-persona-select').locator('option').nth(1).waitFor({ state: 'attached' });
  await page.screenshot({ path: 'test-results/homepage-layout-compact.png', fullPage: true });
  const measurements = await page.evaluate(() => {
    const rect = (selector) => {
      const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
      return { x, y, width, height };
    };
    return {
      headerContent: rect('[data-testid="welcome-header-content"]'),
      main: rect('main'),
      cards: rect('[aria-label="Choose a demo persona"]'),
      officer: rect('[data-testid="role-card-officer"]'),
      startup: rect('[data-testid="role-card-startup"]'),
      evaluator: rect('[data-testid="role-card-evaluator"]'),
      validator: rect('[data-testid="role-card-validator"]'),
      footer: rect('main > div:last-child'),
      workflowHeight: rect('[data-testid="welcome-workflow"]').height,
    };
  });
  expect(measurements.cards.width).toBeLessThanOrEqual(900);
  expect(measurements.cards.x).toBeGreaterThan(150);
  expect(Math.abs(measurements.cards.x - (1365 - measurements.cards.width) / 2)).toBeLessThan(2);
  expect(Math.abs(measurements.officer.y - measurements.startup.y)).toBeLessThan(2);
  expect(Math.abs(measurements.evaluator.y - measurements.validator.y)).toBeLessThan(2);
  expect(measurements.evaluator.y).toBeGreaterThan(measurements.officer.y);
  expect(measurements.officer.height).toBeLessThan(200);
  expect(measurements.footer.height).toBeLessThan(32);
  expect(measurements.workflowHeight).toBeLessThan(40);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(596);

  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.getByTestId('welcome-role-grid')).toHaveCSS('grid-template-columns', /\S+\s+\S+/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1024);
});

test('keeps persona API errors visible on the compact welcome page', async ({ page }) => {
  await page.route('**/api/demo/personas', (route) => route.fulfill({
    status: 500,
    contentType: 'application/json',
    body: JSON.stringify({ error: 'Demo persona service unavailable' }),
  }));
  await page.goto('/');
  const errorBanner = page.getByRole('alert').filter({ hasText: 'Demo personas could not be loaded.' });
  await expect(errorBanner).toBeVisible();
  await expect(errorBanner).toContainText('Demo persona service unavailable');
  await expect(page.getByTestId('role-card-officer')).toBeVisible();
});
