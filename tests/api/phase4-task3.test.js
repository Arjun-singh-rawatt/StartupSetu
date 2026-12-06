import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { clearStoreCache } from '../../server/store/store.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 4 Task 3 — scale catalog and department adoption', () => {
  let env;
  let app;

  async function token(role, personaId) {
    const response = await request(app).post('/api/demo/session').send({ role, personaId });
    expect(response.status).toBe(200);
    return response.body.token;
  }

  async function makeCompletedPilot() {
    const store = JSON.parse(await fs.readFile(env.storePath, 'utf8'));
    const pilot = store.pilots.find((item) => item.id === 'pl-active-1');
    pilot.status = 'Completed';
    pilot.milestones = pilot.milestones.map((milestone) => ({
      ...milestone,
      status: 'Validated',
      validation: { outcome: 'Validate', by: 'val-1', reasons: [], evidenceChecks: [{ evidenceId: 'verified', matches: true }] },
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

  it('creates exactly one catalog entry from a Scale decision and includes validated KPI outcomes', async () => {
    await makeCompletedPilot();
    const officerToken = await token('officer', 'dept-mohua');
    const before = await request(app).get('/api/catalog').set('Authorization', `Bearer ${officerToken}`);
    expect(before.body.entries).toHaveLength(1);

    const decision = await request(app)
      .post('/api/pilots/pl-active-1/decision')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ outcome: 'Scale', justification: 'Validated outcomes support expansion to additional wards.' });
    expect(decision.status).toBe(200);
    expect(decision.body.pilot.decision.catalogEntryId).toBeTruthy();

    const catalog = await request(app).get('/api/catalog').set('Authorization', `Bearer ${officerToken}`);
    expect(catalog.body.entries).toHaveLength(2);
    const created = catalog.body.entries.find((entry) => entry.pilotId === 'pl-active-1');
    expect(created.kpiOutcomes.length).toBeGreaterThan(0);
    expect(created.validatedBy).toContain('val-1');

    const refreshed = await request(app)
      .post('/api/pilots/pl-active-1/decision')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ outcome: 'Scale', justification: 'Retry must not duplicate.' });
    expect(refreshed.status).toBe(409);
    const afterRetry = await request(app).get('/api/catalog').set('Authorization', `Bearer ${officerToken}`);
    expect(afterRetry.body.entries.filter((entry) => entry.pilotId === 'pl-active-1')).toHaveLength(1);
  });

  it('filters and details catalog entries with KPI outcomes', async () => {
    const officerToken = await token('officer', 'dept-mohua');
    const filtered = await request(app)
      .get('/api/catalog?sector=Smart%20Cities&q=streetlight')
      .set('Authorization', `Bearer ${officerToken}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.entries.map((entry) => entry.id)).toEqual(['cat-1']);

    const detail = await request(app).get('/api/catalog/cat-1').set('Authorization', `Bearer ${officerToken}`);
    expect(detail.body.entry.kpiOutcomes).toHaveLength(2);
    expect(detail.body.entry.kpiOutcomes[0].achieved).toBe('9 minutes');
  });

  it('persists an adoption request across departments and allows only the owner to acknowledge it', async () => {
    const owningOfficer = await token('officer', 'dept-mohua');
    const requestingOfficer = await token('officer', 'dept-jal');
    const created = await request(app)
      .post('/api/catalog/cat-1/adoption-requests')
      .set('Authorization', `Bearer ${requestingOfficer}`)
      .send({ note: 'We plan to pilot this telemetry approach across canal pumping stations.' });
    expect(created.status).toBe(201);

    const ownerRefresh = await request(app).get('/api/catalog/adoption-requests')
      .set('Authorization', `Bearer ${owningOfficer}`);
    expect(ownerRefresh.body.requests[0].status).toBe('Requested');
    expect(ownerRefresh.body.requests[0].fromDepartment.shortName).toBe('Jal Shakti');

    const forbiddenAck = await request(app)
      .post(`/api/catalog/adoption-requests/${created.body.request.id}/acknowledge`)
      .set('Authorization', `Bearer ${requestingOfficer}`)
      .send({});
    expect(forbiddenAck.status).toBe(403);

    const acknowledged = await request(app)
      .post(`/api/catalog/adoption-requests/${created.body.request.id}/acknowledge`)
      .set('Authorization', `Bearer ${owningOfficer}`)
      .send({});
    expect(acknowledged.status).toBe(200);
    expect(acknowledged.body.request.status).toBe('Acknowledged');

    const requesterRefresh = await request(app).get('/api/catalog/adoption-requests')
      .set('Authorization', `Bearer ${requestingOfficer}`);
    expect(requesterRefresh.body.requests[0].status).toBe('Acknowledged');
  });
});
