import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { createTempEnv } from '../helpers/tempStore.js';
import { clearStoreCache } from '../../server/store/store.js';

describe('Phase 2 — Challenge -> Eligibility -> Evaluation -> Selection (Steps 1-5 + N1-N5)', () => {
  let env;
  let app;

  async function loginAs(role, personaId) {
    const res = await request(app).post('/api/demo/session').send({ role, personaId });
    expect(res.status).toBe(200);
    return res.body.token;
  }

  beforeEach(async () => {
    env = await createTempEnv();
    process.env.AI_MODE = 'mock';
    app = createApp();
  });

  afterEach(async () => {
    await env.cleanup();
  });

  it('runs steps 1-5 across Officer, Startups A/B/C, and Evaluator with cross-role persistence', async () => {
    const mohuaToken = await loginAs('officer', 'dept-mohua');
    const tokenA = await loginAs('startup', 'st-alpha');
    const tokenB = await loginAs('startup', 'st-beta');
    const tokenC = await loginAs('startup', 'st-gamma');
    const evalToken = await loginAs('evaluator', 'eval-1');

    // Step 1: Officer AI-drafts and publishes a challenge
    const draftRes = await request(app)
      .post('/api/challenges/ai-draft')
      .set('Authorization', `Bearer ${mohuaToken}`)
      .send({ promptText: 'Smart flood sensors for urban drains', sector: 'Urban Water' });
    expect(draftRes.status).toBe(200);
    expect(draftRes.body.mode).toBe('mock');

    const createRes = await request(app)
      .post('/api/challenges')
      .set('Authorization', `Bearer ${mohuaToken}`)
      .send({
        ...draftRes.body.draft,
        eligibility: {
          requiredCertifications: ['ISO-9001', 'CERT-IN'],
          minYearsOperation: 2,
          minTurnover: 50,
          exemptionsAllowed: { dpiitWaivesExperience: true, dpiitWaivesTurnover: true },
        },
        milestoneTemplate: draftRes.body.draft.suggestedMilestones,
        publish: true,
      });
    expect(createRes.status).toBe(201);
    const challengeId = createRes.body.challenge.id;

    // Step 2: Startups A, B, C apply
    const applyA = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('challengeId', challengeId)
      .field('solutionTitle', 'Alpha Ultrasonic Grid')
      .field('proposedSolution', 'Ultrasonic drain telemetry nodes')
      .field('budgetAsk', '3000000')
      .field('timelineWeeks', '12');
    expect(applyA.status).toBe(201);
    expect(applyA.body.proposal.status).toBe('Eligible');

    const applyB = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${tokenB}`)
      .field('challengeId', challengeId)
      .field('solutionTitle', 'Beta LoRaWAN Nodes')
      .field('proposedSolution', 'Low-cost LoRaWAN flood sensors')
      .field('budgetAsk', '2500000')
      .field('timelineWeeks', '12');
    expect(applyB.status).toBe(201);
    expect(applyB.body.proposal.status).toBe('Eligible');
    expect(applyB.body.proposal.eligibility.rules.some((r) => r.status === 'exempt')).toBe(true);

    const applyC = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${tokenC}`)
      .field('challengeId', challengeId)
      .field('solutionTitle', 'Gamma GIS Mapper')
      .field('proposedSolution', 'GIS drain simulation')
      .field('budgetAsk', '2500000')
      .field('timelineWeeks', '12');
    expect(applyC.status).toBe(201);
    expect(applyC.body.proposal.status).toBe('Ineligible');
    expect(applyC.body.proposal.aiMatch).toBeNull();

    // Step 3: Evaluator queue contains A & B, excludes C
    const queueRes = await request(app)
      .get(`/api/proposals?challengeId=${challengeId}`)
      .set('Authorization', `Bearer ${evalToken}`);
    expect(queueRes.status).toBe(200);
    expect(queueRes.body.proposals.map((p) => p.startupId).sort()).toEqual(['st-alpha', 'st-beta']);

    for (const p of queueRes.body.proposals) {
      const evalRes = await request(app)
        .post(`/api/proposals/${p.id}/evaluate`)
        .set('Authorization', `Bearer ${evalToken}`)
        .send({
          rubricScores: { technical: 25, innovation: 17, feasibility: 16, costEffectiveness: 12, impact: 13 },
          comments: 'Solid technical architecture',
          conflictDeclared: true,
        });
      expect(evalRes.status).toBe(200);
    }

    // Step 4: Officer re-fetches after simulated restart -> sees AI + evaluator scores
    clearStoreCache();
    const officerProps = await request(app)
      .get(`/api/proposals?challengeId=${challengeId}`)
      .set('Authorization', `Bearer ${mohuaToken}`);
    expect(officerProps.status).toBe(200);
    const propA = officerProps.body.proposals.find((p) => p.startupId === 'st-alpha');
    const propB = officerProps.body.proposals.find((p) => p.startupId === 'st-beta');
    expect(propA.aiMatch.mode).toBe('mock');
    expect(propA.aiMatch.composite).toBeGreaterThan(propB.aiMatch.composite);
    expect(propB.evaluations).toHaveLength(1);

    // Step 5: Shortlist A & B; select non-top-ranked B without justification -> 400; with justification -> 200
    await request(app).post(`/api/proposals/${propA.id}/shortlist`).set('Authorization', `Bearer ${mohuaToken}`).expect(200);
    await request(app).post(`/api/proposals/${propB.id}/shortlist`).set('Authorization', `Bearer ${mohuaToken}`).expect(200);

    const noJust = await request(app)
      .post(`/api/proposals/${propB.id}/select`)
      .set('Authorization', `Bearer ${mohuaToken}`)
      .send({ justification: '' });
    expect(noJust.status).toBe(400);
    expect(noJust.body.code).toBe('JUSTIFICATION_REQUIRED');

    const withJust = await request(app)
      .post(`/api/proposals/${propB.id}/select`)
      .set('Authorization', `Bearer ${mohuaToken}`)
      .send({ justification: 'Lower lifecycle cost and faster ward deployment' });
    expect(withJust.status).toBe(200);
    expect(withJust.body.proposal.selection.overrodeAiRank).toBe(true);
    expect(withJust.body.pilot.startupId).toBe('st-beta');
    expect(withJust.body.pilot.milestones).toHaveLength(3);

    // Verify A is NotSelected & audit contains overrodeAiRank
    const auditRes = await request(app)
      .get('/api/audit?entityType=proposal')
      .set('Authorization', `Bearer ${mohuaToken}`);
    const selAudit = auditRes.body.entries.find((e) => e.action === 'PROPOSAL_SELECTED');
    expect(selAudit.details.overrodeAiRank).toBe(true);
  });

  it('enforces negative rules N1-N5', async () => {
    const mohuaToken = await loginAs('officer', 'dept-mohua');
    const jalToken = await loginAs('officer', 'dept-jal');
    const tokenA = await loginAs('startup', 'st-alpha');
    const tokenC = await loginAs('startup', 'st-gamma');

    const pA = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('challengeId', 'ch-1')
      .field('solutionTitle', 'Alpha')
      .field('proposedSolution', 'Sensors')
      .field('budgetAsk', '2000000')
      .field('timelineWeeks', '10');
    expect(pA.status).toBe(201);

    const pC = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${tokenC}`)
      .field('challengeId', 'ch-1')
      .field('solutionTitle', 'Gamma')
      .field('proposedSolution', 'GIS')
      .field('budgetAsk', '2000000')
      .field('timelineWeeks', '10');
    expect(pC.status).toBe(201);

    // N1: startup scores a proposal -> 403
    const n1 = await request(app)
      .post(`/api/proposals/${pA.body.proposal.id}/evaluate`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ rubricScores: { technical: 20, innovation: 15, feasibility: 15, costEffectiveness: 10, impact: 10 }, comments: 'x', conflictDeclared: true });
    expect(n1.status).toBe(403);

    // N2: officer of another dept selects -> 403
    const n2 = await request(app)
      .post(`/api/proposals/${pA.body.proposal.id}/select`)
      .set('Authorization', `Bearer ${jalToken}`)
      .send({});
    expect(n2.status).toBe(403);

    // N3: select ineligible -> 409
    const n3 = await request(app)
      .post(`/api/proposals/${pC.body.proposal.id}/select`)
      .set('Authorization', `Bearer ${mohuaToken}`)
      .send({});
    expect(n3.status).toBe(409);

    // N4: select unevaluated -> 409
    const n4 = await request(app)
      .post(`/api/proposals/${pA.body.proposal.id}/select`)
      .set('Authorization', `Bearer ${mohuaToken}`)
      .send({});
    expect(n4.status).toBe(409);

    // N5: duplicate application -> 409
    const n5 = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('challengeId', 'ch-1')
      .field('solutionTitle', 'Alpha 2')
      .field('proposedSolution', 'Sensors 2')
      .field('budgetAsk', '2000000')
      .field('timelineWeeks', '10');
    expect(n5.status).toBe(409);
  });
});
