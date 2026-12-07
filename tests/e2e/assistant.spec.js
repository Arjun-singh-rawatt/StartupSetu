import { expect } from '@playwright/test';
import { test } from './fixtures.js';

async function openRole(page, role, destinationTestId) {
  if (await page.getByTestId('switch-role-btn').count()) await page.getByTestId('switch-role-btn').click();
  await page.getByTestId(`enter-${role}-btn`).waitFor();
  await page.getByTestId(`enter-${role}-btn`).click();
  await page.getByTestId('nav-dashboard').waitFor();
  if (destinationTestId !== 'nav-dashboard') {
    const destinationNav = page.getByTestId(destinationTestId);
    if (await destinationNav.count()) await destinationNav.click();
  }
  await page.getByTestId(destinationTestId).waitFor();
}

test('StartupSetu Assistant keeps its conversation, follows role and page context, and stays non-modal', async ({ page }) => {
  const consoleErrors = [];
  page.on('pageerror', (error) => consoleErrors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });

  await page.goto('/');
  await page.getByTestId('startup-persona-select').waitFor();
  await page.getByTestId('enter-startup-btn').click();
  await page.getByTestId('nav-dashboard').waitFor();

  const main = page.locator('main');
  const before = await main.boundingBox();
  const launcher = page.getByTestId('assistant-launcher');
  await expect(launcher).toBeVisible();
  await launcher.click();
  const panel = page.getByTestId('assistant-panel');
  await expect(panel).toBeVisible();
  const viewport = page.viewportSize();
  const panelBox = await panel.boundingBox();
  expect(panelBox.height).toBeGreaterThanOrEqual(Math.floor(viewport.height * 0.75));
  const after = await main.boundingBox();
  expect(after).toEqual(before);
  await expect(page.getByText(/MVP guidance · Startup/)).toBeVisible();

  const evidenceQuestion = 'Where can I submit milestone evidence?';
  await page.getByTestId('assistant-input').fill(evidenceQuestion);
  await page.getByTestId('assistant-send').click();
  const messages = page.getByTestId('assistant-messages');
  await expect(messages).toContainText('Submit milestone for review');
  await expect(messages).toContainText('From “Dashboard”, open “My Pilot”.');
  await expect(messages.getByRole('button', { name: 'Open My Pilot' })).toBeVisible();

  for (const question of ['How do I apply for a challenge?', 'Where can I check my pilot status?', 'When will I receive payment?']) {
    await page.getByTestId('assistant-input').fill(question);
    await page.getByTestId('assistant-send').click();
    await expect(messages).toContainText(question);
    await expect(messages.getByRole('status')).toHaveCount(0);
  }
  await messages.evaluate((element) => { element.scrollTop = 48; });
  await page.waitForTimeout(250);
  const preservedScrollTop = await messages.evaluate((element) => element.scrollTop);
  await page.getByTestId('assistant-launcher').click();
  await expect(panel).toBeHidden();
  await page.getByTestId('assistant-launcher').click();
  await expect(panel).toBeVisible();
  await expect.poll(() => messages.evaluate((element) => element.scrollTop)).toBe(preservedScrollTop);
  await expect(page.getByTestId('assistant-messages')).toContainText(evidenceQuestion);
  await expect(page.getByTestId('assistant-messages')).toContainText('Submit milestone for review');

  await page.getByTestId('assistant-messages').getByRole('button', { name: 'Open My Pilot' }).first().click();
  await expect(page.getByTestId('my-pilot-page')).toBeVisible();
  await expect(page.getByTestId('assistant-context')).toContainText('My Pilot');
  await page.getByTestId('nav-discover').click();
  await expect(page.getByTestId('discover-challenges-page')).toBeVisible();
  await expect(page.getByTestId('assistant-panel')).toBeVisible();
  await expect(page.getByTestId('assistant-context')).toContainText('Discover Challenges');

  await page.getByLabel('Minimize assistant').click();
  await expect(page.getByTestId('assistant-panel')).toBeHidden();
  await page.getByTestId('assistant-launcher').click();
  await expect(page.getByTestId('assistant-messages')).toContainText(evidenceQuestion);
  await page.getByLabel('Start new conversation').click();
  await expect(page.getByTestId('assistant-messages')).not.toContainText(evidenceQuestion);

  await openRole(page, 'evaluator', 'nav-evaluation-queue');
  await expect(page.getByTestId('evaluation-queue-page')).toBeVisible();
  await page.getByTestId('assistant-launcher').click();
  await page.getByTestId('assistant-input').fill('How do I score an eligible proposal?');
  await page.getByTestId('assistant-send').click();
  await expect(page.getByTestId('assistant-messages')).toContainText('conflict-of-interest declaration');
  await expect(page.getByTestId('assistant-messages')).toContainText('Evaluation Queue');

  await openRole(page, 'validator', 'nav-assigned-pilots');
  await page.getByTestId('assistant-launcher').click();
  await page.getByTestId('assistant-input').fill('How do I verify submitted evidence?');
  await page.getByTestId('assistant-send').click();
  await expect(page.getByTestId('assistant-messages')).toContainText('Verify hash');
  await expect(page.getByTestId('assistant-messages')).toContainText('Validate only when');

  await openRole(page, 'officer', 'nav-dashboard');
  await page.getByTestId('assistant-launcher').click();
  await page.getByTestId('assistant-input').fill('Where can I publish a challenge?');
  await page.getByTestId('assistant-send').click();
  await expect(page.getByTestId('assistant-messages')).toContainText('Publish Challenge');
  await expect(page.getByTestId('assistant-messages')).toContainText('Create Challenge');
  expect(consoleErrors).toEqual([]);
});
