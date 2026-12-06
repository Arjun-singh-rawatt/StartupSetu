import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { clearStoreCache } from '../../server/store/store.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 4 Task 1 — decision pack and officer decision', () => {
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

  it('shows Insufficient data without defaulting to a positive recommendation', async () => {
    const store = JSON.parse(await fs.readFile(env.storePath, 'utf8'));
    store.pilots.find((item) => item.id === 'pl-active-1').kpiReadings = [];
    await fs.writeFile(env.storePath, JSON.stringify(store, null, 2), 'utf8');
    clearStoreCache();
    const startupToken = await token('startup', 'st-alpha');
    const response = await request(app)
      .get('/api/pilots/pl-active-1')
      .set('Authorization', `Bearer ${startupToken}`);

    expect(response.status).toBe(200);
    expect(response.body.pilot.decisionPack.status).toBe('Insufficient data');
    expect(response.body.pilot.decisionPack.recommendation.outcome).toBe('Insufficient data');
    expect(response.body.pilot.decisionPack.overallAchievementPct).toBeNull();
  });

  it('requires justification and records an audited officer decision after completion', async () => {
    const store = JSON.parse(await fs.readFile(env.storePath, 'utf8'));
    const pilot = store.pilots.find((item) => item.id === 'pl-active-1');
    pilot.status = 'Completed';
    pilot.milestones = pilot.milestones.map((milestone) => ({
      ...milestone,
      status: 'Validated',
      validation: { outcome: 'Validate', reasons: [], evidenceChecks: [{ evidenceId: 'evidence-check', matches: true }] },
    }));
    await fs.writeFile(env.storePath, JSON.stringify(store, null, 2), 'utf8');
    clearStoreCache();

    const officerToken = await token('officer', 'dept-mohua');
    const url = '/api/pilots/pl-active-1/decision';
    const missingJustification = await request(app)
      .post(url)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ outcome: 'DoNotScale' });
    expect(missingJustification.status).toBe(400);
    expect(missingJustification.body.code).toBe('JUSTIFICATION_REQUIRED');

    const decision = await request(app)
      .post(url)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ outcome: 'DoNotScale', justification: 'Deployment risks outweigh the measured benefits.' });
    expect(decision.status).toBe(200);
    expect(decision.body.pilot.status).toBe('Decided');
    expect(decision.body.pilot.decision.outcome).toBe('DoNotScale');

    const audit = await request(app).get('/api/audit?entityType=pilot&entityId=pl-active-1')
      .set('Authorization', `Bearer ${officerToken}`);
    expect(audit.body.entries[0].action).toBe('PILOT_DECISION_RECORDED');
  });
});
