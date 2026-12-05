import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 3 Task 1 — pilot and milestone reads', () => {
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

  it('returns pilot details, linked milestones, and calculated KPI progress to its startup and department', async () => {
    const startupToken = await token('startup', 'st-alpha');
    const officerToken = await token('officer', 'dept-mohua');

    const ownPilots = await request(app).get('/api/pilots').set('Authorization', `Bearer ${startupToken}`);
    expect(ownPilots.status).toBe(200);
    expect(ownPilots.body.pilots.length).toBeGreaterThan(0);
    const active = ownPilots.body.pilots.find((pilot) => pilot.id === 'pl-active-1');
    expect(active.challenge.kpis.length).toBeGreaterThan(0);
    expect(active.kpiSummary[0]).toMatchObject({ name: 'Sensor Uptime', latestValue: 99.2 });
    expect(active.kpiSummary[0].achievementPct).toBeGreaterThan(100);

    const milestones = await request(app)
      .get('/api/pilots/pl-active-1/milestones')
      .set('Authorization', `Bearer ${startupToken}`);
    expect(milestones.status).toBe(200);
    expect(milestones.body.milestones.map((item) => item.id)).toEqual(['ms-1', 'ms-2']);

    const departmentPilots = await request(app).get('/api/pilots').set('Authorization', `Bearer ${officerToken}`);
    expect(departmentPilots.body.pilots.map((pilot) => pilot.id)).toContain('pl-active-1');
  });

  it('does not expose another startup or department pilot', async () => {
    const otherStartupToken = await token('startup', 'st-gamma');
    const otherOfficerToken = await token('officer', 'dept-jal');

    const startupList = await request(app).get('/api/pilots').set('Authorization', `Bearer ${otherStartupToken}`);
    expect(startupList.status).toBe(200);
    expect(startupList.body.pilots).toHaveLength(0);

    const hiddenPilot = await request(app)
      .get('/api/pilots/pl-active-1')
      .set('Authorization', `Bearer ${otherOfficerToken}`);
    expect(hiddenPilot.status).toBe(403);

    const startupForbidden = await request(app)
      .get('/api/pilots/pl-active-1')
      .set('Authorization', `Bearer ${otherStartupToken}`);
    expect(startupForbidden.status).toBe(403);
  });
});
