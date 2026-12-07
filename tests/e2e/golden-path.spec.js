import fs from 'node:fs/promises';
import path from 'node:path';
import { expect } from '@playwright/test';
import { test } from './fixtures.js';
import { tamperDemoAuditEntry } from '../../scripts/demo-tamper.js';

async function saveHandoff(page, testInfo, name) {
  const hasHorizontalOverflow = await page.evaluate(() => (
    document.documentElement.scrollWidth > window.innerWidth + 1
    || document.body.scrollWidth > window.innerWidth + 1
  ));
  expect(hasHorizontalOverflow, `Horizontal overflow at ${name}`).toBe(false);
  const screenshotPath = path.resolve('test-results', 'phase5-handoffs', `${name}.png`);
  await fs.mkdir(path.dirname(screenshotPath), { recursive: true });
  await page.screenshot({ path: screenshotPath, fullPage: true });
}

async function enterOfficer(page, personaId = 'dept-mohua') {
  if (await page.getByTestId('switch-role-btn').count()) await page.getByTestId('switch-role-btn').click();
  await page.getByTestId('role-card-officer').waitFor();
  await page.getByTestId('officer-persona-select').selectOption(personaId);
  await page.getByTestId('enter-officer-btn').click();
  await page.getByTestId('nav-dashboard').waitFor();
}

async function enterStartup(page, personaId) {
  if (await page.getByTestId('switch-role-btn').count()) await page.getByTestId('switch-role-btn').click();
  await page.getByTestId('role-card-startup').waitFor();
  await page.getByTestId('startup-persona-select').selectOption(personaId);
  await page.getByTestId('enter-startup-btn').click();
  await page.getByTestId('nav-discover').waitFor();
  await page.getByTestId('nav-discover').click();
}

async function enterEvaluator(page) {
  if (await page.getByTestId('switch-role-btn').count()) await page.getByTestId('switch-role-btn').click();
  await page.getByTestId('role-card-evaluator').waitFor();
  await page.getByTestId('enter-evaluator-btn').click();
  await page.getByTestId('nav-dashboard').waitFor();
  await page.getByTestId('nav-evaluation-queue').click();
  await page.getByTestId('evaluation-queue-page').waitFor();
}

async function enterValidator(page) {
  if (await page.getByTestId('switch-role-btn').count()) await page.getByTestId('switch-role-btn').click();
  await page.getByTestId('role-card-validator').waitFor();
  await page.getByTestId('enter-validator-btn').click();
  await page.getByTestId('nav-assigned-pilots').waitFor();
  await page.getByTestId('nav-assigned-pilots').click();
  await page.getByTestId('validator-assigned-pilots').waitFor();
}

async function readStore(storePath) {
  return JSON.parse(await fs.readFile(storePath, 'utf8'));
}

async function submitMilestone(page, milestone, filename, evidenceText, measuredValue) {
  const entry = page.getByTestId(`milestone-entry-${milestone.id}`);
  await entry.getByLabel(`Evidence files for ${milestone.name}`).setInputFiles({
    name: filename,
    mimeType: 'text/plain',
    buffer: Buffer.from(evidenceText),
  });
  await entry.getByRole('button', { name: 'Upload' }).click();
  await expect(entry.getByLabel('Linked evidence').getByRole('option', { name: filename })).toHaveCount(1);
  await entry.getByLabel('Measured value').fill(String(measuredValue));
  await entry.getByLabel('Measured at').fill('2026-12-01');
  await entry.getByLabel('Linked evidence').selectOption({ label: filename });
  await entry.getByLabel('Reading note').fill('Recorded from the attached field telemetry export.');
  await entry.getByRole('button', { name: 'Save KPI reading' }).click();
  await expect(entry.getByRole('button', { name: 'Save KPI reading' })).toBeDisabled();
  await entry.getByLabel('Submission note').fill('Evidence and KPI readings submitted for independent review.');
  await entry.getByTestId(`submit-milestone-${milestone.id}`).click();
}

async function validateMilestone(page, milestoneId, outcome = 'Validate') {
  await page.getByTestId(`review-milestone-${milestoneId}`).click();
  const evidenceRow = page.locator('[data-testid^="evidence-review-"]').first();
  const evidenceId = (await evidenceRow.getAttribute('data-testid')).replace('evidence-review-', '');
  await page.getByTestId(`verify-evidence-${evidenceId}`).click();
  await expect(page.getByTestId(`hash-badge-${evidenceId}`)).toContainText('Match');
  const kpiReview = page.locator('[data-testid^="kpi-review-"]').first();
  await kpiReview.getByLabel('Review finding').selectOption({ label: 'Supported' });
  await kpiReview.getByLabel('Review note').fill('The recorded value is supported by the verified evidence.');
  await page.getByTestId('save-kpi-reviews').click();
  for (const item of ['evidenceRelevant', 'datesConsistent', 'readingsPlausible', 'noIntegrityMismatch']) {
    const checkbox = page.getByTestId(`check-${item}`);
    if (!(await checkbox.isChecked())) await checkbox.check();
  }
  await page.getByTestId(outcome === 'Validate' ? 'validate-milestone' : 'request-milestone-changes').click();
}

test('golden path hands off a multi-role pilot and survives a server restart', async ({ browser, e2eServer }, testInfo) => {
  test.setTimeout(5 * 60 * 1000);
  const consoleErrors = [];
  const contexts = await Promise.all(Array.from({ length: 4 }, () => browser.newContext({ viewport: { width: 1366, height: 900 } })));
  const [officerContext, startupContext, evaluatorContext, validatorContext] = contexts;
  const [officer, startup, evaluator, validator] = await Promise.all(contexts.map((context) => context.newPage()));
  for (const page of [officer, startup, evaluator, validator]) {
    page.setDefaultTimeout(15_000);
    page.setDefaultNavigationTimeout(20_000);
    page.on('pageerror', (error) => consoleErrors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  }

  try {
    await officer.goto('/');
    await enterOfficer(officer);
    await officer.getByTestId('nav-create-challenge').click();
    const challengeTitle = 'Ward 14 Flood Sensor Pilot E2E';
    await officer.getByTestId('challenge-title-input').fill(challengeTitle);
    await officer.getByTestId('challenge-problem-input').fill('Deploy field sensors and verify ward flood alerts against recorded telemetry.');
    await officer.getByTestId('publish-challenge-btn').click();
    await officer.getByTestId('applicants-page').waitFor();
    const challengePicker = officer.locator('#applicants-ch-select');
    await challengePicker.selectOption({ label: `${challengeTitle} (Published)` });
    const challengeId = await challengePicker.inputValue();
    await saveHandoff(officer, testInfo, '01-officer-published-challenge');

    await startup.goto('/');
    await enterStartup(startup, 'st-alpha');
    await startup.reload();
    await startup.getByTestId('nav-discover').click();
    const challengeCard = startup.getByTestId(`challenge-card-${challengeId}`);
    await challengeCard.getByTestId(`apply-btn-${challengeId}`).click();
    await startup.getByTestId('proposal-title-input').fill('Alpha Predictive Drain Sensors');
    await startup.getByTestId('proposal-solution-input').fill('Predictive ultrasonic stormwater telemetry with ward-level alert dashboards and calibration reporting.');
    await startup.getByTestId('submit-proposal-btn').click();
    await startup.getByTestId(`my-app-${challengeId}`).waitFor();
    await saveHandoff(startup, testInfo, '02-alpha-applied');

    await enterStartup(startup, 'st-beta');
    await startup.reload();
    await startup.getByTestId('nav-discover').click();
    await startup.getByTestId(`challenge-card-${challengeId}`).getByTestId(`apply-btn-${challengeId}`).click();
    await startup.getByTestId('proposal-title-input').fill('Beta LoRaWAN Flood Nodes');
    await startup.getByTestId('proposal-solution-input').fill('Low-cost LoRaWAN ward nodes with operational telemetry exports and service support.');
    await startup.getByTestId('proposal-budget-input').fill('4000000');
    await startup.getByTestId('submit-proposal-btn').click();
    const applications = startup.getByTestId(`my-app-${challengeId}`);
    await expect(applications).toContainText('exempt');
    await expect(applications).toContainText('DPIIT');
    await saveHandoff(startup, testInfo, '03-beta-applied-with-dpiit-exemption');

    await enterStartup(startup, 'st-gamma');
    await startup.reload();
    await startup.getByTestId('nav-discover').click();
    await startup.getByTestId(`challenge-card-${challengeId}`).getByTestId(`apply-btn-${challengeId}`).click();
    await startup.getByTestId('proposal-title-input').fill('Gamma Drain Mapping Suite');
    await startup.getByTestId('proposal-solution-input').fill('Municipal GIS drain mapping and standard sensor reporting.');
    await startup.getByTestId('submit-proposal-btn').click();
    await expect(startup.getByTestId(`my-app-${challengeId}`)).toContainText('fail');
    await saveHandoff(startup, testInfo, '04-gamma-ineligible');

    await evaluator.goto('/');
    await enterEvaluator(evaluator);
    const alphaEvaluation = evaluator.getByTestId('eval-card-st-alpha').filter({ hasText: challengeTitle });
    await alphaEvaluation.getByTestId('open-score-btn-st-alpha').click();
    await evaluator.getByTestId('eval-comments-input').fill('Strong predictive telemetry approach and deployment capacity.');
    await evaluator.getByTestId('eval-coi-checkbox').check();
    await evaluator.getByTestId('submit-eval-btn-st-alpha').click();
    const betaEvaluation = evaluator.getByTestId('eval-card-st-beta').filter({ hasText: challengeTitle });
    await betaEvaluation.getByTestId('open-score-btn-st-beta').click();
    await evaluator.getByTestId('eval-comments-input').fill('Promising low-cost deployment; monitor field support.');
    await evaluator.getByTestId('eval-coi-checkbox').check();
    await evaluator.getByTestId('submit-eval-btn-st-beta').click();
    await saveHandoff(evaluator, testInfo, '05-evaluator-scored-alpha-and-beta');

    await officer.reload();
    await officer.getByTestId('nav-applicants').click();
    await officer.locator('#applicants-ch-select').selectOption(challengeId);
    await expect(officer.getByTestId('proposal-card-st-alpha')).toBeVisible();
    await expect(officer.getByTestId('proposal-card-st-beta')).toBeVisible();
    await expect(officer.getByTestId('tab-ineligible')).toContainText('1');
    await officer.getByTestId('tab-ineligible').click();
    await expect(officer.getByTestId('proposal-card-st-gamma')).toBeVisible();
    await officer.getByTestId('tab-eligible').click();
    await officer.getByTestId('shortlist-btn-st-alpha').click();
    await officer.getByTestId('shortlist-btn-st-beta').click();
    await officer.getByTestId('override-justification-st-beta').fill('Selected for lower deployment cost and faster ward coverage.');
    await officer.getByTestId('select-btn-st-beta').click();
    await officer.getByTestId('nav-pilots').click();
    await officer.getByTestId('officer-pilots-page').waitFor();
    const storeAfterSelection = await readStore(e2eServer.storePath);
    const pilot = storeAfterSelection.pilots.find((item) => item.challengeId === challengeId);
    expect(pilot).toBeTruthy();
    expect(pilot.startupId).toBe('st-beta');
    const selectedProposal = storeAfterSelection.proposals.find((item) => item.startupId === 'st-beta' && item.challengeId === challengeId);
    expect(selectedProposal.selection.overrodeAiRank).toBe(true);
    await saveHandoff(officer, testInfo, '06-officer-selected-beta-with-override');

    await enterStartup(startup, 'st-alpha');
    await startup.getByTestId('nav-my-applications').click();
    await expect(startup.getByTestId(`my-app-${challengeId}`)).toContainText('NotSelected');
    await saveHandoff(startup, testInfo, '07-alpha-sees-not-selected');

    await enterStartup(startup, 'st-beta');
    await startup.getByTestId('nav-my-pilot').click();
    await expect(startup.getByTestId('my-pilot-page')).toContainText(challengeTitle);
    const firstMilestone = pilot.milestones[0];
    await submitMilestone(startup, firstMilestone, 'ward-sensor-initial.txt', 'Initial ward telemetry, uptime 92 percent.', 92);
    await saveHandoff(startup, testInfo, '08-beta-submitted-first-milestone');

    const firstSubmission = await readStore(e2eServer.storePath);
    const firstEvidence = firstSubmission.evidences.find((item) => item.milestoneId === firstMilestone.id);
    expect(firstEvidence).toBeTruthy();
    const evidencePath = path.resolve(e2eServer.uploadsDir, firstEvidence.storedName);
    expect(evidencePath.startsWith(path.resolve(e2eServer.uploadsDir))).toBe(true);
    await fs.writeFile(evidencePath, 'Tampered after upload to test validator integrity checks.');

    await validator.goto('/');
    await enterValidator(validator);
    await validator.getByTestId(`review-milestone-${firstMilestone.id}`).click();
    await validator.getByTestId(`verify-evidence-${firstEvidence.id}`).click();
    await expect(validator.getByTestId(`hash-badge-${firstEvidence.id}`)).toContainText('MISMATCH');
    await validator.locator('[data-testid^="validator-milestone-review"] textarea').fill('The evidence file hash does not match the uploaded bytes.');
    await validator.getByTestId('request-milestone-changes').click();
    await expect(validator.getByText(/Milestone request changes recorded/i)).toBeVisible();
    await saveHandoff(validator, testInfo, '09-validator-requested-changes-after-hash-mismatch');

    await startup.reload();
    await startup.getByTestId('nav-my-pilot').click();
    await expect(startup.getByTestId(`validator-feedback-${firstMilestone.id}`)).toContainText('hash does not match');
    await submitMilestone(startup, firstMilestone, 'ward-sensor-corrected.txt', 'Corrected ward telemetry, uptime 96 percent.', 96);
    await saveHandoff(startup, testInfo, '10-beta-resubmitted-corrected-evidence');

    await validator.reload();
    await validator.getByTestId('nav-assigned-pilots').click();
    await validator.getByTestId('validator-assigned-pilots').waitFor();
    await validator.getByTestId(`review-milestone-${firstMilestone.id}`).click();
    const cleanEvidence = (await readStore(e2eServer.storePath)).evidences.filter((item) => item.milestoneId === firstMilestone.id).at(-1);
    await validator.getByTestId(`verify-evidence-${cleanEvidence.id}`).click();
    await expect(validator.getByTestId(`hash-badge-${cleanEvidence.id}`)).toContainText('Match');
    const kpiCard = validator.locator('[data-testid^="kpi-review-"]').first();
    await kpiCard.getByLabel('Review finding').selectOption({ label: 'Supported' });
    await kpiCard.getByLabel('Review note').fill('Corrected telemetry is supported by the evidence.');
    await validator.getByTestId('save-kpi-reviews').click();
    for (const item of ['evidenceRelevant', 'datesConsistent', 'readingsPlausible', 'noIntegrityMismatch']) {
      const checkbox = validator.getByTestId(`check-${item}`);
      if (!(await checkbox.isChecked())) await checkbox.check();
    }
    await validator.getByTestId('validate-milestone').click();
    await saveHandoff(validator, testInfo, '11-validator-validated-corrected-evidence');

    await officer.reload();
    await officer.getByTestId('nav-pilots').click();
    const firstPilotButton = officer.locator('[data-testid^="pilot-select-"]').filter({ hasText: challengeTitle });
    await firstPilotButton.click();
    await officer.getByTestId(`release-payment-${firstMilestone.id}`).click();
    await saveHandoff(officer, testInfo, '12-officer-released-first-milestone-payment');

    await startup.reload();
    await startup.getByTestId('nav-my-pilot').click();
    const secondMilestone = pilot.milestones[1];
    await submitMilestone(startup, secondMilestone, 'ward-handover.txt', 'Handover telemetry, uptime 100 percent.', 100);
    await saveHandoff(startup, testInfo, '13-beta-submitted-second-milestone');
    await validator.reload();
    await validator.getByTestId('nav-assigned-pilots').click();
    await validator.getByTestId('validator-assigned-pilots').waitFor();
    await validateMilestone(validator, secondMilestone.id);
    await saveHandoff(validator, testInfo, '14-validator-validated-second-milestone');
    await officer.reload();
    await officer.getByTestId('nav-pilots').click();
    await officer.locator('[data-testid^="pilot-select-"]').filter({ hasText: challengeTitle }).click();
    await officer.getByTestId(`release-payment-${secondMilestone.id}`).click();
    await officer.getByTestId('complete-pilot').click();
    await expect(officer.getByTestId('pilot-decision-form')).toBeVisible();
    await officer.getByTestId('decision-outcome').selectOption('Scale');
    await officer.getByTestId('decision-justification').fill('Validated ward uptime and verified field evidence support wider deployment.');
    await officer.getByTestId('record-pilot-decision').click();
    await expect(officer.getByTestId('recorded-pilot-decision')).toContainText('Scale');
    await saveHandoff(officer, testInfo, '15-officer-completed-and-scaled-pilot');

    await officer.getByTestId('nav-scale-catalog').click();
    await expect(officer.getByTestId('scale-catalog-page')).toBeVisible();
    const catalogEntry = (await readStore(e2eServer.storePath)).catalogEntries.find((item) => item.pilotId === pilot.id);
    await expect(officer.getByTestId(`catalog-entry-${catalogEntry.id}`)).toBeVisible();
    await officer.getByTestId(`catalog-entry-${catalogEntry.id}`).click();
    await expect(officer.getByTestId('catalog-entry-detail')).toBeVisible();
    await saveHandoff(officer, testInfo, '16-mohua-reviewed-scaled-catalog-entry');

    await enterOfficer(officer, 'dept-jal');
    await officer.getByTestId('nav-scale-catalog').click();
    await officer.getByTestId(`catalog-entry-${catalogEntry.id}`).click();
    await officer.getByTestId('catalog-entry-detail').getByPlaceholder('Describe the intended use in your department').fill('Reuse validated sensor telemetry for early flood warnings.');
    await officer.getByTestId('request-adoption').click();
    await saveHandoff(officer, testInfo, '17-jal-shakti-requested-adoption');

    await enterOfficer(officer, 'dept-mohua');
    await officer.getByTestId('nav-scale-catalog').click();
    const request = (await readStore(e2eServer.storePath)).adoptionRequests.find((item) => item.catalogEntryId === catalogEntry.id);
    await officer.getByTestId(`acknowledge-adoption-${request.id}`).click();
    await saveHandoff(officer, testInfo, '18-mohua-acknowledged-adoption');

    await officer.getByTestId('nav-audit-trail').click();
    await officer.getByTestId('verify-integrity').click();
    await expect(officer.getByTestId('audit-verification-result')).toContainText('Integrity verified');
    await saveHandoff(officer, testInfo, '19-audit-chain-valid');
    await tamperDemoAuditEntry(e2eServer.storePath);
    await officer.getByTestId('verify-integrity').click();
    await expect(officer.getByTestId('audit-verification-result')).toContainText('Integrity verification failed');
    await saveHandoff(officer, testInfo, '20-audit-tamper-detected');

    await e2eServer.restart();
    await officer.reload();
    await officer.getByTestId('nav-audit-trail').click();
    await officer.getByTestId('verify-integrity').click();
    await expect(officer.getByTestId('audit-verification-result')).toContainText('Integrity verification failed');
    await startup.reload();
    await startup.getByTestId('nav-my-pilot').click();
    await expect(startup.getByTestId('my-pilot-page')).toContainText('Decided');
    await officer.getByTestId('nav-scale-catalog').click();
    await expect(officer.getByTestId('catalog-adoption-requests')).toContainText('Acknowledged');
    await saveHandoff(officer, testInfo, '21-restart-persistence-confirmed');

    expect(consoleErrors).toEqual([]);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
