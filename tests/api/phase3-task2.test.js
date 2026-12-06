import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 3 Task 2 — milestone evidence and KPI submission', () => {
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

  it('uploads real bytes, authorizes file access, verifies hashes, imports KPI rows, and submits the milestone', async () => {
    const startupToken = await token('startup', 'st-alpha');
    const otherStartupToken = await token('startup', 'st-gamma');
    const validatorToken = await token('validator', 'val-1');

    const uploaded = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-2/evidence')
      .set('Authorization', `Bearer ${startupToken}`)
      .attach('files', Buffer.from('Ward 14 acceptance report'), { filename: 'acceptance.txt', contentType: 'text/plain' });
    expect(uploaded.status).toBe(201);
    const evidence = uploaded.body.evidence[0];
    expect(evidence.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(evidence.storedName).toMatch(/^pl-active-1\//);

    const file = await request(app)
      .get(`/api/evidence/${evidence.id}/file`)
      .set('Authorization', `Bearer ${startupToken}`);
    expect(file.status).toBe(200);
    expect(file.text).toBe('Ward 14 acceptance report');

    const verified = await request(app)
      .post(`/api/evidence/${evidence.id}/verify`)
      .set('Authorization', `Bearer ${validatorToken}`);
    expect(verified.body.matches).toBe(true);
    expect(verified.body.computedHash).toBe(evidence.sha256);

    const mismatch = await request(app)
      .post('/api/evidence/evd-mismatch-1/verify')
      .set('Authorization', `Bearer ${validatorToken}`);
    expect(mismatch.status).toBe(200);
    expect(mismatch.body.matches).toBe(false);

    const forbidden = await request(app)
      .get(`/api/evidence/${evidence.id}/file`)
      .set('Authorization', `Bearer ${otherStartupToken}`);
    expect(forbidden.status).toBe(404);

    const imported = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-2/kpi-readings/csv')
      .set('Authorization', `Bearer ${startupToken}`)
      .send({ csvText: 'kpiId,value,measuredAt,note\nkpi-a1,95,2026-12-01,uptime\nkpi-unknown,nope,2026-12-01,bad' });
    expect(imported.status).toBe(200);
    expect(imported.body.imported).toBe(1);
    expect(imported.body.errors).toEqual([{ row: 3, error: "Unknown kpiId 'kpi-unknown'" }]);

    const submitted = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-2/submit')
      .set('Authorization', `Bearer ${startupToken}`)
      .send({ note: 'Deployment evidence and uptime readings attached.' });
    expect(submitted.status).toBe(200);
    expect(submitted.body.milestone.status).toBe('Submitted');
    expect(submitted.body.milestone.submission.evidenceIds).toContain(evidence.id);
    expect(submitted.body.milestone.submission.kpiReadingIds).toHaveLength(1);
  });

  it('rejects unsupported extensions and non-startup writes', async () => {
    const startupToken = await token('startup', 'st-alpha');
    const officerToken = await token('officer', 'dept-mohua');

    const unsupported = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-2/evidence')
      .set('Authorization', `Bearer ${startupToken}`)
      .attach('files', Buffer.from('bad'), { filename: 'payload.exe', contentType: 'text/plain' });
    expect(unsupported.status).toBe(415);

    const forbidden = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-2/kpi-readings')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ kpiId: 'kpi-a1', value: 95 });
    expect(forbidden.status).toBe(403);
  });

  it('rejects empty and nonnumeric KPI values while accepting numeric zero', async () => {
    const startupToken = await token('startup', 'st-alpha');
    for (const value of [null, '', '   ', false, [], {}]) {
      const invalid = await request(app)
        .post('/api/pilots/pl-active-1/milestones/ms-2/kpi-readings')
        .set('Authorization', `Bearer ${startupToken}`)
        .send({ kpiId: 'kpi-a1', value });
      expect(invalid.status).toBe(400);
      expect(invalid.body.code).toBe('INVALID_KPI_VALUE');
    }

    const zero = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-2/kpi-readings')
      .set('Authorization', `Bearer ${startupToken}`)
      .send({ kpiId: 'kpi-a1', value: 0 });
    expect(zero.status).toBe(201);
    expect(zero.body.readings[0].value).toBe(0);
  });

  it('serves evidence filenames containing non-Latin characters safely', async () => {
    const startupToken = await token('startup', 'st-alpha');
    const uploaded = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-2/evidence')
      .set('Authorization', `Bearer ${startupToken}`)
      .attach('files', Buffer.from('Unicode file'), { filename: 'रिपोर्ट.txt', contentType: 'text/plain' });
    expect(uploaded.status).toBe(201);

    const file = await request(app)
      .get(`/api/evidence/${uploaded.body.evidence[0].id}/file`)
      .set('Authorization', `Bearer ${startupToken}`);
    expect(file.status).toBe(200);
    expect(file.headers['content-disposition']).toContain("filename*=UTF-8''");
    expect(file.text).toBe('Unicode file');
  });
});
