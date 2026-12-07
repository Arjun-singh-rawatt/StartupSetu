import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { mutate } from '../../server/store/store.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 3 Task 6 — cross-role pilot execution and N6-N11', () => {
  let env;
  let app;
  let previousAiMode;

  async function token(role, personaId) {
    const response = await request(app).post('/api/demo/session').send({ role, personaId });
    expect(response.status).toBe(200);
    return response.body.token;
  }

  beforeEach(async () => {
    previousAiMode = process.env.AI_MODE;
    process.env.AI_MODE = 'mock';
    env = await createTempEnv();
    app = createApp();
  });

  afterEach(async () => {
    await env.cleanup();
    if (previousAiMode === undefined) delete process.env.AI_MODE;
    else process.env.AI_MODE = previousAiMode;
  });

  it('runs selection, request-changes, resubmission, validation, and payment across all four roles', async () => {
    const officerToken = await token('officer', 'dept-mohua');
    const startupAToken = await token('startup', 'st-alpha');
    const startupBToken = await token('startup', 'st-beta');
    const evaluatorToken = await token('evaluator', 'eval-1');
    const validatorToken = await token('validator', 'val-1');

    const challengeResponse = await request(app)
      .post('/api/challenges')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({
        title: 'Ward Flood Sensor Pilot',
        problem: 'Improve flood warning coverage and sensor uptime across municipal wards.',
        sector: 'Urban Water',
        budgetMax: 3000000,
        durationWeeks: 12,
        kpis: [{ id: 'kpi-ward-uptime', name: 'Ward sensor uptime', unit: '%', baseline: 80, target: 98, direction: 'higher' }],
        eligibility: {
          requiredCertifications: ['ISO-9001', 'CERT-IN'],
          minYearsOperation: 2,
          minTurnover: 50,
          exemptionsAllowed: { dpiitWaivesExperience: true, dpiitWaivesTurnover: true },
        },
        milestoneTemplate: [{ name: 'Ward deployment', amount: 1500000, dueWeek: 6 }, { name: 'Operations handover', amount: 1500000, dueWeek: 12 }],
        publish: true,
      });
    expect(challengeResponse.status).toBe(201);
    const challengeId = challengeResponse.body.challenge.id;

    const submittedA = await request(app)
      .post('/api/proposals').set('Authorization', `Bearer ${startupAToken}`)
      .field('challengeId', challengeId).field('solutionTitle', 'Alpha Ward Sensor Grid')
      .field('proposedSolution', 'Ultrasonic flood sensors with municipal alert telemetry')
      .field('budgetAsk', '2000000').field('timelineWeeks', '10');
    expect(submittedA.status).toBe(201);

    const submittedB = await request(app)
      .post('/api/proposals').set('Authorization', `Bearer ${startupBToken}`)
      .field('challengeId', challengeId).field('solutionTitle', 'Beta LoRaWAN Ward Nodes')
      .field('proposedSolution', 'Low-cost LoRaWAN flood sensors for rapid municipal deployment')
      .field('budgetAsk', '2200000').field('timelineWeeks', '10');
    expect(submittedB.status).toBe(201);
    expect(submittedB.body.proposal.eligibility.rules.some((rule) => rule.status === 'exempt')).toBe(true);

    const evaluationQueue = await request(app)
      .get(`/api/proposals?challengeId=${challengeId}`).set('Authorization', `Bearer ${evaluatorToken}`);
    expect(evaluationQueue.body.proposals).toHaveLength(2);
    for (const proposal of evaluationQueue.body.proposals) {
      await request(app)
        .post(`/api/proposals/${proposal.id}/evaluate`).set('Authorization', `Bearer ${evaluatorToken}`)
        .send({ rubricScores: { technical: 26, innovation: 16, feasibility: 16, costEffectiveness: 12, impact: 12 }, comments: 'Reviewed deployment feasibility and operating plan.', conflictDeclared: true })
        .expect(200);
    }

    const officerRefresh = await request(app).get(`/api/proposals?challengeId=${challengeId}`).set('Authorization', `Bearer ${officerToken}`);
    const proposalA = officerRefresh.body.proposals.find((proposal) => proposal.startupId === 'st-alpha');
    const proposalB = officerRefresh.body.proposals.find((proposal) => proposal.startupId === 'st-beta');
    await request(app).post(`/api/proposals/${proposalA.id}/shortlist`).set('Authorization', `Bearer ${officerToken}`).expect(200);
    await request(app).post(`/api/proposals/${proposalB.id}/shortlist`).set('Authorization', `Bearer ${officerToken}`).expect(200);
    const selection = await request(app)
      .post(`/api/proposals/${proposalB.id}/select`).set('Authorization', `Bearer ${officerToken}`)
      .send({ justification: 'Selected for lower deployment cost and faster ward coverage.' });
    expect(selection.status).toBe(200);
    const pilotId = selection.body.pilot.id;
    const firstMilestoneId = selection.body.pilot.milestones[0].id;

    const startupARefresh = await request(app).get('/api/proposals').set('Authorization', `Bearer ${startupAToken}`);
    expect(startupARefresh.body.proposals.find((proposal) => proposal.id === proposalA.id).status).toBe('NotSelected');
    const startupBRefresh = await request(app).get('/api/pilots').set('Authorization', `Bearer ${startupBToken}`);
    expect(startupBRefresh.body.pilots.find((pilot) => pilot.id === pilotId).milestones).toHaveLength(2);

    // N11: another startup cannot read the selected startup's pilot.
    const N11 = await request(app).get(`/api/pilots/${pilotId}`).set('Authorization', `Bearer ${startupAToken}`);
    expect(N11.status).toBe(403);

    const paymentBeforeValidation = await request(app)
      .post(`/api/pilots/${pilotId}/milestones/${firstMilestoneId}/payment`)
      .set('Authorization', `Bearer ${officerToken}`).send({});
    // N6
    expect(paymentBeforeValidation.status).toBe(409);

    const evidenceOneResponse = await request(app)
      .post(`/api/pilots/${pilotId}/milestones/${firstMilestoneId}/evidence`)
      .set('Authorization', `Bearer ${startupBToken}`)
      .attach('files', Buffer.from('Ward telemetry export, initial reading 65 percent.'), { filename: 'ward-telemetry.txt', contentType: 'text/plain' });
    expect(evidenceOneResponse.status).toBe(201);
    const evidenceOne = evidenceOneResponse.body.evidence[0];
    const readingOneResponse = await request(app)
      .post(`/api/pilots/${pilotId}/milestones/${firstMilestoneId}/kpi-readings`)
      .set('Authorization', `Bearer ${startupBToken}`)
      .send({ kpiId: 'kpi-ward-uptime', value: 65, measuredAt: '2026-12-01T09:00:00.000Z', note: 'Initial ward sample.', evidenceId: evidenceOne.id });
    expect(readingOneResponse.status).toBe(201);
    await request(app)
      .post(`/api/pilots/${pilotId}/milestones/${firstMilestoneId}/submit`)
      .set('Authorization', `Bearer ${startupBToken}`)
      .send({ note: 'Initial telemetry and KPI sample submitted.' })
      .expect(200);

    const officerSubmissionRefresh = await request(app).get(`/api/pilots/${pilotId}`).set('Authorization', `Bearer ${officerToken}`);
    const submittedMilestone = officerSubmissionRefresh.body.pilot.milestones.find((item) => item.id === firstMilestoneId);
    expect(submittedMilestone.evidence.map((item) => item.id)).toContain(evidenceOne.id);
    expect(submittedMilestone.kpiReadings).toHaveLength(1);

    const hashVerification = await request(app)
      .post(`/api/evidence/${evidenceOne.id}/verify`).set('Authorization', `Bearer ${validatorToken}`);
    expect(hashVerification.body.matches).toBe(true);
    await request(app)
      .post(`/api/pilots/${pilotId}/milestones/${firstMilestoneId}/kpi-reviews`)
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ reviews: [{ readingId: readingOneResponse.body.readings[0].id, outcome: 'Not supported', note: 'Submitted uptime is below the supporting ward sensor export.' }] })
      .expect(200);

    const requestChanges = await request(app)
      .post(`/api/pilots/${pilotId}/milestones/${firstMilestoneId}/validation`)
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ outcome: 'Request changes', reasons: ['Replace the incomplete sensor export and submit a corrected uptime sample.'], submissionRevision: submittedMilestone.activeSubmission.submittedAt });
    expect(requestChanges.body.milestone.status).toBe('ChangesRequested');

    const startupChangesRefresh = await request(app).get(`/api/pilots/${pilotId}`).set('Authorization', `Bearer ${startupBToken}`);
    const changesMilestone = startupChangesRefresh.body.pilot.milestones.find((item) => item.id === firstMilestoneId);
    expect(changesMilestone.validation.reasons[0]).toContain('Replace the incomplete sensor export');
    expect(changesMilestone.previousEvidence.map((item) => item.id)).toContain(evidenceOne.id);

    const evidenceTwoResponse = await request(app)
      .post(`/api/pilots/${pilotId}/milestones/${firstMilestoneId}/evidence`)
      .set('Authorization', `Bearer ${startupBToken}`)
      .attach('files', Buffer.from('Corrected ward telemetry export, 95 percent uptime.'), { filename: 'ward-telemetry-corrected.txt', contentType: 'text/plain' });
    expect(evidenceTwoResponse.status).toBe(201);
    const evidenceTwo = evidenceTwoResponse.body.evidence[0];
    const readingTwoResponse = await request(app)
      .post(`/api/pilots/${pilotId}/milestones/${firstMilestoneId}/kpi-readings`)
      .set('Authorization', `Bearer ${startupBToken}`)
      .send({ kpiId: 'kpi-ward-uptime', value: 95, measuredAt: '2026-12-02T09:00:00.000Z', note: 'Corrected sample verified against export.', evidenceId: evidenceTwo.id });
    expect(readingTwoResponse.status).toBe(201);
    await request(app)
      .post(`/api/pilots/${pilotId}/milestones/${firstMilestoneId}/submit`)
      .set('Authorization', `Bearer ${startupBToken}`)
      .send({ note: 'Corrected evidence and uptime reading resubmitted.' })
      .expect(200);

    const validatorRefresh = await request(app).get('/api/pilots').set('Authorization', `Bearer ${validatorToken}`);
    const rework = validatorRefresh.body.pilots.find((pilot) => pilot.id === pilotId).milestones.find((item) => item.id === firstMilestoneId);
    expect(rework.evidence.map((item) => item.id)).toEqual([evidenceTwo.id]);
    expect(rework.kpiReadings.map((item) => item.id)).toEqual([readingTwoResponse.body.readings[0].id]);
    expect(rework.history.find((event) => event.status === 'Resubmitted').previousSubmission.evidenceIds).toEqual([evidenceOne.id]);
    await request(app).post(`/api/evidence/${evidenceTwo.id}/verify`).set('Authorization', `Bearer ${validatorToken}`).expect(200).then((response) => expect(response.body.matches).toBe(true));
    await request(app)
      .post(`/api/pilots/${pilotId}/milestones/${firstMilestoneId}/kpi-reviews`)
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ reviews: [{ readingId: readingTwoResponse.body.readings[0].id, outcome: 'Supported', note: 'Corrected sample agrees with the attached export.' }] })
      .expect(200);

    const validated = await request(app)
      .post(`/api/pilots/${pilotId}/milestones/${firstMilestoneId}/validation`)
      .set('Authorization', `Bearer ${validatorToken}`)
      .send({ outcome: 'Validate', checklist: { evidenceRelevant: true, datesConsistent: true, readingsPlausible: true, noIntegrityMismatch: true }, submissionRevision: rework.activeSubmission.submittedAt });
    expect(validated.status).toBe(200);
    expect(validated.body.milestone.status).toBe('Validated');

    const officerValidatedRefresh = await request(app).get(`/api/pilots/${pilotId}`).set('Authorization', `Bearer ${officerToken}`);
    expect(officerValidatedRefresh.body.pilot.milestones.find((item) => item.id === firstMilestoneId).status).toBe('Validated');
    const payment = await request(app)
      .post(`/api/pilots/${pilotId}/milestones/${firstMilestoneId}/payment`)
      .set('Authorization', `Bearer ${officerToken}`).send({});
    expect(payment.status).toBe(200);

    const startupPaymentRefresh = await request(app).get(`/api/pilots/${pilotId}`).set('Authorization', `Bearer ${startupBToken}`);
    const paidMilestone = startupPaymentRefresh.body.pilot.milestones.find((item) => item.id === firstMilestoneId);
    expect(paidMilestone.status).toBe('PaymentReleased');
    expect(paidMilestone.payment.amount).toBe(1500000);
    expect(paidMilestone.payment.ref).toBe(payment.body.payment.ref);
  });

  it('covers N9 oversize upload and N10 path traversal in evidence file access', async () => {
    const startupToken = await token('startup', 'st-alpha');
    const tooLarge = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-2/evidence')
      .set('Authorization', `Bearer ${startupToken}`)
      .attach('files', Buffer.alloc(10 * 1024 * 1024 + 1, 'x'), { filename: 'oversized.txt', contentType: 'text/plain' });
    expect(tooLarge.status).toBe(413);

    await mutate((draft) => {
      draft.evidences.find((evidence) => evidence.id === 'evd-valid-1').storedName = '../../store.json';
    }, {
      actorRole: 'test', actorId: 'fixture', action: 'TEST_PATH_TRAVERSAL_FIXTURE', entityType: 'evidence', entityId: 'evd-valid-1',
    });
    const traversal = await request(app)
      .get('/api/evidence/evd-valid-1/file')
      .set('Authorization', `Bearer ${startupToken}`);
    expect(traversal.status).toBe(404);
    expect(traversal.body.code).toBe('FILE_NOT_FOUND');
  });
});
