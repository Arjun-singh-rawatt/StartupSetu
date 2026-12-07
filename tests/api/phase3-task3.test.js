import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { createApp } from '../../server/index.js';
import { clearStoreCache } from '../../server/store/store.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 3 Task 3 — validator milestone review', () => {
  let env;
  let app;

  async function token(role, personaId) {
    const response = await request(app).post('/api/demo/session').send({ role, personaId });
    expect(response.status).toBe(200);
    return response.body.token;
  }

  beforeEach(async () => {
    env = await createTempEnv();
    app = createApp();
  });

  afterEach(async () => {
    await env.cleanup();
  });

  it('lists submitted milestones and blocks validation on hash mismatch, unreviewed KPI, or incomplete checklist', async () => {
    const validatorToken = await token('validator', 'val-1');
    const startupToken = await token('startup', 'st-alpha');
    const assigned = await request(app).get('/api/pilots').set('Authorization', `Bearer ${validatorToken}`);
    expect(assigned.status).toBe(200);
    expect(assigned.body.pilots.map((pilot) => pilot.id)).toContain('pl-active-1');

    const outcomeUrl = '/api/pilots/pl-active-1/milestones/ms-1/validation';
    const submissionRevision = assigned.body.pilots.find((pilot) => pilot.id === 'pl-active-1').milestones.find((item) => item.id === 'ms-1').activeSubmission.submittedAt;
    const checks = { evidenceRelevant: true, datesConsistent: true, readingsPlausible: true, noIntegrityMismatch: true };
    const mismatch = await request(app).post(outcomeUrl).set('Authorization', `Bearer ${validatorToken}`).send({ outcome: 'Validate', checklist: checks, submissionRevision });
    expect(mismatch.status).toBe(409);
    expect(mismatch.body.code).toBe('EVIDENCE_HASH_MISMATCH');

    const kpiIds = await request(app).get('/api/pilots/pl-active-1').set('Authorization', `Bearer ${validatorToken}`);
    const readings = kpiIds.body.pilot.milestones.find((item) => item.id === 'ms-1').kpiReadings;
    const missingNote = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-1/kpi-reviews')
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ reviews: [{ readingId: readings[0].id, outcome: 'Supported', note: '' }] });
    expect(missingNote.status).toBe(400);

    const store = JSON.parse(await fs.readFile(env.storePath, 'utf8'));
    const mismatchEvidence = store.evidences.find((item) => item.id === 'evd-mismatch-1');
    const actualBytes = await fs.readFile(path.join(env.uploadsDir, mismatchEvidence.storedName));
    mismatchEvidence.sha256 = crypto.createHash('sha256').update(actualBytes).digest('hex');
    await fs.writeFile(env.storePath, JSON.stringify(store, null, 2), 'utf8');
    clearStoreCache();

    const unreviewed = await request(app).post(outcomeUrl).set('Authorization', `Bearer ${validatorToken}`).send({ outcome: 'Validate', checklist: checks, submissionRevision });
    expect(unreviewed.status).toBe(409);
    expect(unreviewed.body.code).toBe('KPI_UNREVIEWED');

    const oneReview = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-1/kpi-reviews')
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ reviews: [{ readingId: readings[0].id, outcome: 'Supported', note: 'Value matches the telemetry extract.' }] });
    expect(oneReview.status).toBe(200);
    const stillUnreviewed = await request(app).post(outcomeUrl).set('Authorization', `Bearer ${validatorToken}`).send({ outcome: 'Validate', checklist: checks, submissionRevision });
    expect(stillUnreviewed.status).toBe(409);
    expect(stillUnreviewed.body.code).toBe('KPI_UNREVIEWED');

    await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-1/kpi-reviews')
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ reviews: [{ readingId: readings[1].id, outcome: 'Not supported', note: 'Sensor export contradicts the reported accuracy.' }] })
      .expect(200);

    const incomplete = await request(app)
      .post(outcomeUrl)
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ outcome: 'Validate', checklist: { ...checks, datesConsistent: false }, submissionRevision });
    expect(incomplete.status).toBe(409);
    expect(incomplete.body.code).toBe('CHECKLIST_INCOMPLETE');

    const validated = await request(app).post(outcomeUrl).set('Authorization', `Bearer ${validatorToken}`).send({ outcome: 'Validate', checklist: checks, submissionRevision });
    expect(validated.status).toBe(200);
    expect(validated.body.milestone.status).toBe('Validated');
    expect(validated.body.milestone.validation.evidenceChecks.every((item) => item.matches)).toBe(true);

    const startupRead = await request(app).get('/api/pilots/pl-active-1').set('Authorization', `Bearer ${startupToken}`);
    expect(startupRead.body.pilot.milestones.find((item) => item.id === 'ms-1').validation.outcome).toBe('Validate');
  });

  it('requires reasons for request-changes and reject outcomes', async () => {
    const validatorToken = await token('validator', 'val-1');
    const url = '/api/pilots/pl-active-1/milestones/ms-1/validation';
    const pilotView = await request(app).get('/api/pilots/pl-active-1').set('Authorization', `Bearer ${validatorToken}`);
    const submissionRevision = pilotView.body.pilot.milestones.find((item) => item.id === 'ms-1').activeSubmission.submittedAt;
    const missingReasons = await request(app)
      .post(url)
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ outcome: 'Request changes' });
    expect(missingReasons.status).toBe(400);
    expect(missingReasons.body.code).toBe('REASONS_REQUIRED');

    const requested = await request(app)
      .post(url)
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ outcome: 'Request changes', reasons: ['Evidence hash mismatch must be resolved.'], submissionRevision });
    expect(requested.status).toBe(200);
    expect(requested.body.milestone.status).toBe('ChangesRequested');
    expect(requested.body.milestone.validation.reasons).toContain('Evidence hash mismatch must be resolved.');
  });

  it('requires reasons when rejecting a milestone', async () => {
    const validatorToken = await token('validator', 'val-1');
    const url = '/api/pilots/pl-active-1/milestones/ms-1/validation';
    const pilotView = await request(app).get('/api/pilots/pl-active-1').set('Authorization', `Bearer ${validatorToken}`);
    const submissionRevision = pilotView.body.pilot.milestones.find((item) => item.id === 'ms-1').activeSubmission.submittedAt;
    const missingReasons = await request(app)
      .post(url)
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ outcome: 'Reject' });
    expect(missingReasons.status).toBe(400);
    expect(missingReasons.body.code).toBe('REASONS_REQUIRED');

    const rejected = await request(app)
      .post(url)
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ outcome: 'Reject', reasons: ['The submitted readings conflict with the evidence.'], submissionRevision });
    expect(rejected.status).toBe(200);
    expect(rejected.body.milestone.status).toBe('Rejected');
  });

  it('blocks other roles from recording KPI reviews', async () => {
    const startupToken = await token('startup', 'st-alpha');
    const response = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-1/kpi-reviews')
      .set('Authorization', `Bearer ${startupToken}`)
      .send({ reviews: [] });
    expect(response.status).toBe(403);
  });

  it('rejects malformed KPI reviews and non-text validation reasons', async () => {
    const validatorToken = await token('validator', 'val-1');
    const badReview = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-1/kpi-reviews')
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ reviews: [null] });
    expect(badReview.status).toBe(400);
    expect(badReview.body.code).toBe('INVALID_KPI_REVIEW');

    const badReason = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-1/validation')
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ outcome: 'Reject', reasons: [null] });
    expect(badReason.status).toBe(400);
    expect(badReason.body.code).toBe('INVALID_REASONS');
  });
});
