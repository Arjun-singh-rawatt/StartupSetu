import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 3 Admin portal and RBAC', () => {
  let env;
  let app;

  beforeEach(async () => {
    env = await createTempEnv();
    app = createApp();
  });

  afterEach(async () => {
    await env.cleanup();
  });

  async function adminToken(code = 'test-admin-demo-code') {
    const response = await request(app).post('/api/demo/admin-session').send({ code });
    return response;
  }

  it('requires the server-configured Admin demo code and keeps Admin out of public persona sessions', async () => {
    const invalid = await adminToken('incorrect-code');
    expect(invalid.status).toBe(401);
    expect(invalid.body.code).toBe('INVALID_ADMIN_CODE');

    const selfGrant = await request(app).post('/api/demo/session').send({ role: 'admin', personaId: 'admin-demo' });
    expect(selfGrant.status).toBe(400);
    expect(selfGrant.body.code).toBe('INVALID_ROLE');

    const accepted = await adminToken();
    expect(accepted.status).toBe(200);
    expect(accepted.body.actor).toMatchObject({ role: 'admin', personaId: 'admin-demo' });
  });

  it('restricts admin APIs to Admin and keeps lifecycle routes unavailable to Admin', async () => {
    const accepted = await adminToken();
    const adminAuth = { Authorization: `Bearer ${accepted.body.token}` };
    const startup = await request(app).post('/api/demo/session').send({ role: 'startup', personaId: 'st-alpha' });
    const startupAuth = { Authorization: `Bearer ${startup.body.token}` };

    expect((await request(app).get('/api/admin/users').set(startupAuth)).status).toBe(403);
    expect((await request(app).get('/api/admin/users')).status).toBe(401);
    expect((await request(app).get('/api/admin/users').set(adminAuth)).status).toBe(200);
    expect((await request(app).get('/api/challenges').set(adminAuth)).status).toBe(403);
    expect((await request(app).get('/api/pilots').set(adminAuth)).status).toBe(403);
  });

  it('lists simulated demo accounts, persists role/status changes, rejects Admin assignment, and audits updates', async () => {
    const accepted = await adminToken();
    const auth = { Authorization: `Bearer ${accepted.body.token}` };
    const activeStartup = await request(app).post('/api/demo/session').send({ role: 'startup', personaId: 'st-alpha' });
    const listed = await request(app).get('/api/admin/users').set(auth);
    expect(listed.body.simulated).toBe(true);
    expect(listed.body.users).toHaveLength(8);
    const id = 'startup:st-alpha';

    const inactive = await request(app).patch(`/api/admin/users/${id}`).set(auth).send({ active: false });
    expect(inactive.status).toBe(200);
    expect(inactive.body.user.status).toBe('Inactive');
    const blockedSession = await request(app).post('/api/demo/session').send({ role: 'startup', personaId: 'st-alpha' });
    expect(blockedSession.status).toBe(403);
    expect(blockedSession.body.code).toBe('ACCOUNT_INACTIVE');
    const revokedExistingSession = await request(app).get('/api/demo/me').set('Authorization', `Bearer ${activeStartup.body.token}`);
    expect(revokedExistingSession.status).toBe(403);

    const invalidRole = await request(app).patch(`/api/admin/users/${id}`).set(auth).send({ role: 'admin' });
    expect(invalidRole.status).toBe(400);
    expect(invalidRole.body.code).toBe('INVALID_ASSIGNED_ROLE');

    const reassigned = await request(app).patch(`/api/admin/users/${id}`).set(auth).send({ role: 'evaluator', active: true });
    expect(reassigned.status).toBe(200);
    expect(reassigned.body.user.role).toBe('evaluator');
    expect(reassigned.body.user.status).toBe('Active');
    const audit = await request(app).get('/api/admin/audit').set(auth);
    expect(audit.body.entries[0].action).toBe('ADMIN_DEMO_USER_UPDATED');
  });

  it('returns a permission matrix matching lifecycle route boundaries and only supported settings', async () => {
    const accepted = await adminToken();
    const auth = { Authorization: `Bearer ${accepted.body.token}` };
    const matrix = await request(app).get('/api/admin/permissions').set(auth);
    const createChallenge = matrix.body.permissions.find((item) => item.permission === 'Create and publish challenges');
    const manageUsers = matrix.body.permissions.find((item) => item.permission === 'Manage simulated demo users');
    expect(createChallenge.roles).toMatchObject({ officer: true, startup: false, evaluator: false, validator: false, admin: false });
    expect(manageUsers.roles.admin).toBe(true);

    const settings = await request(app).get('/api/admin/settings').set(auth);
    expect(settings.body).toMatchObject({ persistence: 'Local JSON files', simulated: true, adminAccessConfigured: true });
    expect(settings.body).not.toHaveProperty('adminDemoCode');
    expect(settings.body).not.toHaveProperty('sessionSecret');
  });
});
