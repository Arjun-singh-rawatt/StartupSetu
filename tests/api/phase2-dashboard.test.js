import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { clearStoreCache } from '../../server/store/store.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 2 dashboards', () => {
  let env;
  let app;

  beforeEach(async () => {
    env = await createTempEnv();
    app = createApp();
  });

  afterEach(async () => {
    await env.cleanup();
  });

  async function getWorkspace(role, personaId) {
    const session = await request(app).post('/api/demo/session').send({ role, personaId });
    expect(session.status).toBe(200);
    return request(app).get('/api/demo/me').set('Authorization', `Bearer ${session.body.token}`);
  }

  it.each([
    ['officer', 'dept-mohua', 'pilots'],
    ['startup', 'st-alpha', 'my-pilot'],
    ['evaluator', 'eval-1', 'evaluation-queue'],
    ['validator', 'val-1', 'assigned-pilots'],
  ])('returns dashboard activity and a role-scoped workflow for %s', async (role, personaId, targetTab) => {
    const response = await getWorkspace(role, personaId);

    expect(response.status).toBe(200);
    expect(response.body.summary.cards.length).toBeGreaterThan(0);
    expect(response.body.summary.recentActivity).toEqual(expect.any(Array));
    expect(response.body.summary.recentActivity.length).toBeLessThanOrEqual(5);
    expect(response.body.summary.workflow).toEqual(expect.objectContaining({
      title: expect.any(String),
      subtitle: expect.any(String),
      items: expect.any(Array),
      targetTab,
    }));

    if (role === 'startup' || role === 'officer') {
      expect(response.body.summary.workflow.total).toBeGreaterThan(0);
      expect(response.body.summary.workflow.percent).toBeGreaterThanOrEqual(0);
      expect(response.body.summary.workflow.percent).toBeLessThanOrEqual(100);
    }
    if (role === 'validator') {
      expect(response.body.summary.workflow.items.every((item) => item.status === 'Submitted')).toBe(true);
    }
    if (role === 'evaluator') {
      expect(response.body.summary.workflow.title).toBe('Evaluation queue');
    }
  });

  it('keeps startup workflow navigation in the startup menu when there is no active pilot', async () => {
    const store = JSON.parse(await fs.readFile(env.storePath, 'utf8'));
    for (const pilot of store.pilots.filter((item) => item.startupId === 'st-alpha')) pilot.status = 'Completed';
    await fs.writeFile(env.storePath, JSON.stringify(store, null, 2), 'utf8');
    clearStoreCache();

    const response = await getWorkspace('startup', 'st-alpha');

    expect(response.status).toBe(200);
    expect(response.body.summary.workflow.items).toEqual([]);
    expect(response.body.summary.workflow.targetTab).toBe('my-pilot');
  });
});
