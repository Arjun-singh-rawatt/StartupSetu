import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { clearStoreCache } from '../../server/store/store.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 4 Task 2 — pilot completion and decision failure paths', () => {
  let env;
  let app;

  async function token(role, personaId) {
    const response = await request(app).post('/api/demo/session').send({ role, personaId });
    expect(response.status).toBe(200);
    return response.body.token;
  }

  async function makeCompletedPilot(status = 'Completed') {
    const store = JSON.parse(await fs.readFile(env.storePath, 'utf8'));
    const pilot = store.pilots.find((item) => item.id === 'pl-active-1');
    pilot.status = status;
    pilot.milestones = pilot.milestones.map((milestone) => ({
      ...milestone,
      status: 'Validated',
      validation: { outcome: 'Validate', reasons: [], evidenceChecks: [{ evidenceId: 'reviewed-file', matches: true }] },
    }));
    await fs.writeFile(env.storePath, JSON.stringify(store, null, 2), 'utf8');
    clearStoreCache();
  }

  beforeEach(async () => {
    env = await createTempEnv();
    app = createApp();
  });

  afterEach(async () => {
    await env.cleanup();
  });

  it('blocks completion and decisions until every milestone is validated', async () => {
    const officerToken = await token('officer', 'dept-mohua');
    const complete = await request(app)
      .post('/api/pilots/pl-active-1/complete')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({});
    expect(complete.status).toBe(409);
    expect(complete.body.code).toBe('MILESTONES_NOT_VALIDATED');

    const decision = await request(app)
      .post('/api/pilots/pl-active-1/decision')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ outcome: 'DoNotScale', justification: 'The pilot is incomplete.' });
    expect(decision.status).toBe(409);
    expect(decision.body.code).toBe('PILOT_NOT_READY_FOR_DECISION');
  });

  it('completes a validated pilot and records a DoNotScale decision', async () => {
    await makeCompletedPilot('Active');
    const officerToken = await token('officer', 'dept-mohua');
    const startupToken = await token('startup', 'st-alpha');

    const completed = await request(app)
      .post('/api/pilots/pl-active-1/complete')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({});
    expect(completed.status).toBe(200);
    expect(completed.body.pilot.status).toBe('Completed');

    const startupRefresh = await request(app).get('/api/pilots/pl-active-1')
      .set('Authorization', `Bearer ${startupToken}`);
    expect(startupRefresh.body.pilot.status).toBe('Completed');

    const decision = await request(app)
      .post('/api/pilots/pl-active-1/decision')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ outcome: 'DoNotScale', justification: 'Field performance did not justify wider deployment.' });
    expect(decision.status).toBe(200);
    expect(decision.body.pilot.status).toBe('Decided');
    expect(decision.body.pilot.decision.outcome).toBe('DoNotScale');
  });

  it('releases a validated milestone payment after completion and decision', async () => {
    await makeCompletedPilot('Active');
    const officerToken = await token('officer', 'dept-mohua');
    await request(app).post('/api/pilots/pl-active-1/complete')
      .set('Authorization', `Bearer ${officerToken}`).send({}).expect(200);
    await request(app).post('/api/pilots/pl-active-1/decision')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ outcome: 'DoNotScale', justification: 'The trial did not meet scale criteria.' }).expect(200);

    const payment = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-1/payment')
      .set('Authorization', `Bearer ${officerToken}`).send({});
    expect(payment.status).toBe(200);
    expect(payment.body.payment.amount).toBeGreaterThan(0);
  });

  it('reopens an extended pilot with additional pending milestones and department-visible updates', async () => {
    await makeCompletedPilot();
    const officerToken = await token('officer', 'dept-mohua');
    const startupToken = await token('startup', 'st-alpha');
    const extensionMilestones = [
      { name: 'Additional Ward Trial', amount: 100000, dueWeek: 18 },
      { name: 'Extended Seasonal Review', amount: 50000, dueWeek: 22 },
    ];

    const extended = await request(app)
      .post('/api/pilots/pl-active-1/decision')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ outcome: 'Extend', justification: 'A second season is needed to verify reliability.', extensionMilestones });
    expect(extended.status).toBe(200);
    expect(extended.body.pilot.status).toBe('Active');
    expect(extended.body.pilot.decision.outcome).toBe('Extend');
    expect(extended.body.pilot.decisionHistory).toHaveLength(1);
    expect(extended.body.pilot.milestones.slice(-2).map((milestone) => milestone.status)).toEqual(['Pending', 'Pending']);
    expect(extended.body.pilot.extensionBudget).toBe(150000);

    const startupRefresh = await request(app).get('/api/pilots/pl-active-1')
      .set('Authorization', `Bearer ${startupToken}`);
    expect(startupRefresh.body.pilot.milestones.map((milestone) => milestone.name)).toContain('Additional Ward Trial');
    expect(startupRefresh.body.pilot.decisionHistory[0].outcome).toBe('Extend');
  });

  it('allows only DoNotScale as the decision for a terminated pilot', async () => {
    const officerToken = await token('officer', 'dept-mohua');
    await request(app)
      .post('/api/pilots/pl-active-1/terminate')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ reason: 'Critical deployment dependency was withdrawn.' })
      .expect(200);

    const forbiddenOutcome = await request(app)
      .post('/api/pilots/pl-active-1/decision')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ outcome: 'Scale', justification: 'Attempt to override termination.' });
    expect(forbiddenOutcome.status).toBe(409);
    expect(forbiddenOutcome.body.code).toBe('TERMINATED_PILOT_DECISION');

    const decision = await request(app)
      .post('/api/pilots/pl-active-1/decision')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ outcome: 'DoNotScale', justification: 'The pilot was terminated.' });
    expect(decision.status).toBe(200);
    expect(decision.body.pilot.status).toBe('Decided');
    expect(decision.body.pilot.decision.outcome).toBe('DoNotScale');
  });
});
