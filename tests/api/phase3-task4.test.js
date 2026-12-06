import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 3 Task 4 — changes requested and resubmission history', () => {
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

  it('shows validator reasons to the startup and resubmits a fresh attempt while retaining the prior review and submission', async () => {
    const validatorToken = await token('validator', 'val-1');
    const startupToken = await token('startup', 'st-alpha');
    const validationUrl = '/api/pilots/pl-active-1/milestones/ms-1/validation';
    const reason = 'Replace the mismatched sensor export and attach a corrected uptime reading.';
    const originalView = await request(app).get('/api/pilots/pl-active-1').set('Authorization', `Bearer ${validatorToken}`);
    const originalRevision = originalView.body.pilot.milestones.find((item) => item.id === 'ms-1').activeSubmission.submittedAt;

    const requested = await request(app)
      .post(validationUrl)
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ outcome: 'Request changes', reasons: [reason], submissionRevision: originalRevision });
    expect(requested.status).toBe(200);
    expect(requested.body.milestone.status).toBe('ChangesRequested');

    const startupView = await request(app).get('/api/pilots/pl-active-1').set('Authorization', `Bearer ${startupToken}`);
    const changeRequested = startupView.body.pilot.milestones.find((item) => item.id === 'ms-1');
    expect(changeRequested.validation.reasons).toContain(reason);
    expect(changeRequested.evidence).toHaveLength(0);
    expect(changeRequested.previousEvidence).toHaveLength(2);

    const prematureSubmit = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-1/submit')
      .set('Authorization', `Bearer ${startupToken}`)
      .send({ note: 'Resubmitted' });
    expect(prematureSubmit.status).toBe(409);
    expect(prematureSubmit.body.code).toBe('EVIDENCE_REQUIRED');

    const uploaded = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-1/evidence')
      .set('Authorization', `Bearer ${startupToken}`)
      .attach('files', Buffer.from('Corrected telemetry export'), { filename: 'corrected-telemetry.txt', contentType: 'text/plain' });
    expect(uploaded.status).toBe(201);
    const correctedEvidence = uploaded.body.evidence[0];

    const oldEvidenceReading = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-1/kpi-readings')
      .set('Authorization', `Bearer ${startupToken}`)
      .send({ kpiId: 'kpi-a1', value: 96, evidenceId: 'evd-valid-1' });
    expect(oldEvidenceReading.status).toBe(400);
    expect(oldEvidenceReading.body.code).toBe('INVALID_EVIDENCE');

    const reading = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-1/kpi-readings')
      .set('Authorization', `Bearer ${startupToken}`)
      .send({ kpiId: 'kpi-a1', value: 97.5, measuredAt: '2026-12-05T09:00:00.000Z', note: 'Corrected reading', evidenceId: correctedEvidence.id });
    expect(reading.status).toBe(201);

    const resubmitted = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-1/submit')
      .set('Authorization', `Bearer ${startupToken}`)
      .send({ note: 'Corrected evidence and KPI reading attached.' });
    expect(resubmitted.status).toBe(200);
    expect(resubmitted.body.milestone.status).toBe('Submitted');
    expect(resubmitted.body.milestone.submission.evidenceIds).toEqual([correctedEvidence.id]);
    expect(resubmitted.body.milestone.submission.kpiReadingIds).toEqual([reading.body.readings[0].id]);
    expect(resubmitted.body.milestone.validation).toBeNull();
    const staleDecision = await request(app)
      .post(validationUrl)
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ outcome: 'Reject', reasons: ['Stale decision'], submissionRevision: originalRevision });
    expect(staleDecision.status).toBe(409);
    expect(staleDecision.body.code).toBe('SUBMISSION_CHANGED');
    const resubmissionEvent = resubmitted.body.milestone.history.find((event) => event.status === 'Resubmitted');
    expect(resubmissionEvent.previousValidation.reasons).toContain(reason);
    expect(resubmissionEvent.previousSubmission.evidenceIds).toEqual(['evd-valid-1', 'evd-mismatch-1']);

    const validatorQueue = await request(app).get('/api/pilots').set('Authorization', `Bearer ${validatorToken}`);
    const validatorMilestone = validatorQueue.body.pilots.find((pilot) => pilot.id === 'pl-active-1').milestones.find((item) => item.id === 'ms-1');
    expect(validatorMilestone.evidence.map((item) => item.id)).toEqual([correctedEvidence.id]);
    expect(validatorMilestone.kpiReadings.map((item) => item.id)).toEqual([reading.body.readings[0].id]);
    expect(validatorMilestone.history.find((event) => event.status === 'Resubmitted').previousEvidence.map((item) => item.id)).toEqual(['evd-valid-1', 'evd-mismatch-1']);
  });
});
