import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { clearStoreCache } from '../../server/store/store.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 4 Task 5 — role-specific next actions and dashboard summaries', () => {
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

  it('returns a navigable next action and role-scoped summary cards for all four roles', async () => {
    const roles = [
      ['officer', 'dept-mohua'],
      ['startup', 'st-alpha'],
      ['evaluator', 'eval-1'],
      ['validator', 'val-1'],
    ];
    for (const [role, personaId] of roles) {
      const authToken = await token(role, personaId);
      const response = await request(app).get('/api/demo/me').set('Authorization', `Bearer ${authToken}`);
      expect(response.status).toBe(200);
      expect(response.body.nextAction.title).toBeTruthy();
      expect(response.body.nextAction.detail).toBeTruthy();
      expect(response.body.nextAction.targetTab).toBeTruthy();
      expect(response.body.summary.cards.length).toBeGreaterThan(0);
      expect(response.body.summary.cards.every((card) => typeof card.value === 'number')).toBe(true);
    }
  });

  it('prioritizes newly ready officer work after a hard refresh', async () => {
    const store = JSON.parse(await fs.readFile(env.storePath, 'utf8'));
    const pilot = store.pilots.find((item) => item.id === 'pl-active-1');
    pilot.milestones[0].status = 'Validated';
    await fs.writeFile(env.storePath, JSON.stringify(store, null, 2), 'utf8');
    clearStoreCache();

    const officerToken = await token('officer', 'dept-mohua');
    const response = await request(app).get('/api/demo/me').set('Authorization', `Bearer ${officerToken}`);
    expect(response.body.nextAction.title).toBe('Release validated milestone payment');
    expect(response.body.nextAction.targetTab).toBe('pilots');
    expect(response.body.summary.cards.find((card) => card.label === 'Payments awaiting release').value).toBe(1);
  });

  it('excludes terminated pilot payments and prompts for a final decision after extension termination', async () => {
    const store = JSON.parse(await fs.readFile(env.storePath, 'utf8'));
    const pilot = store.pilots.find((item) => item.id === 'pl-active-1');
    pilot.status = 'Terminated';
    pilot.milestones[0].status = 'Validated';
    pilot.decision = { outcome: 'Extend', at: '2026-01-01T00:00:00.000Z' };
    pilot.decisionHistory = [pilot.decision];
    await fs.writeFile(env.storePath, JSON.stringify(store, null, 2), 'utf8');
    clearStoreCache();

    const officerToken = await token('officer', 'dept-mohua');
    const response = await request(app).get('/api/demo/me').set('Authorization', `Bearer ${officerToken}`);
    expect(response.body.nextAction.title).toBe('Record a pilot decision');
    expect(response.body.summary.cards.find((card) => card.label === 'Payments awaiting release').value).toBe(0);
  });
});
