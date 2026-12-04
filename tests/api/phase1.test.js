import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import fs from 'node:fs/promises';
import { createApp } from '../../server/index.js';
import { clearStoreCache, mutate } from '../../server/store/store.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 1 — Foundation, Demo Session, RBAC, Persistence & Audit', () => {
  let env;
  let app;

  beforeEach(async () => {
    env = await createTempEnv();
    app = createApp();
  });

  afterEach(async () => {
    await env.cleanup();
  });

  it('serves health and seeded personas (2 depts, 4 startups)', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const personas = await request(app).get('/api/demo/personas');
    expect(personas.status).toBe(200);
    expect(personas.body.departments).toHaveLength(2);
    expect(personas.body.startups).toHaveLength(4);
  });

  it('issues signed demo sessions for 4 roles and rejects admin', async () => {
    const bad = await request(app)
      .post('/api/demo/session')
      .send({ role: 'admin', personaId: 'admin-1' });
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe('INVALID_ROLE');

    const officerRes = await request(app)
      .post('/api/demo/session')
      .send({ role: 'officer', personaId: 'dept-mohua' });
    expect(officerRes.status).toBe(200);
    expect(officerRes.body.token).toBeTruthy();

    const meRes = await request(app)
      .get('/api/demo/me')
      .set('Authorization', `Bearer ${officerRes.body.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.actor.role).toBe('officer');
    expect(meRes.body.nextAction).toBeTruthy();
  });

  it('enforces RBAC (401 unauthenticated, 403 wrong role on audit)', async () => {
    const unauth = await request(app).get('/api/audit');
    expect(unauth.status).toBe(401);

    const startupSession = await request(app)
      .post('/api/demo/session')
      .send({ role: 'startup', personaId: 'st-alpha' });
    const forbidden = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${startupSession.body.token}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe('FORBIDDEN');

    const validatorSession = await request(app)
      .post('/api/demo/session')
      .send({ role: 'validator', personaId: 'val-1' });
    const allowed = await request(app)
      .get('/api/audit/verify')
      .set('Authorization', `Bearer ${validatorSession.body.token}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.valid).toBe(true);
  });

  it('persists mutations across simulated server restarts and serializes concurrent writes', async () => {
    await Promise.all([
      mutate(
        (draft) => {
          draft.startups.push({ id: 'st-conc-1', name: 'Conc 1' });
        },
        { actorRole: 'startup', actorId: 'st-conc-1', action: 'STARTUP_REGISTERED', entityType: 'startup', entityId: 'st-conc-1' }
      ),
      mutate(
        (draft) => {
          draft.startups.push({ id: 'st-conc-2', name: 'Conc 2' });
        },
        { actorRole: 'startup', actorId: 'st-conc-2', action: 'STARTUP_REGISTERED', entityType: 'startup', entityId: 'st-conc-2' }
      ),
    ]);

    // Simulate server restart by clearing in-memory cache
    clearStoreCache();
    const personas = await request(app).get('/api/demo/personas');
    const names = personas.body.startups.map((s) => s.name);
    expect(names).toContain('Conc 1');
    expect(names).toContain('Conc 2');
  });

  it('detects audit log tampering with brokenAtSeq', async () => {
    const officerSession = await request(app)
      .post('/api/demo/session')
      .send({ role: 'officer', personaId: 'dept-mohua' });

    const before = await request(app)
      .get('/api/audit/verify')
      .set('Authorization', `Bearer ${officerSession.body.token}`);
    expect(before.body.valid).toBe(true);

    // Tamper with store.json directly on disk
    const raw = JSON.parse(await fs.readFile(env.storePath, 'utf8'));
    raw.auditLog[0].action = 'TAMPERED_ACTION';
    await fs.writeFile(env.storePath, JSON.stringify(raw, null, 2), 'utf8');
    clearStoreCache();

    const after = await request(app)
      .get('/api/audit/verify')
      .set('Authorization', `Bearer ${officerSession.body.token}`);
    expect(after.status).toBe(200);
    expect(after.body.valid).toBe(false);
    expect(after.body.brokenAtSeq).toBe(1);
  });
});
