import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { mutate } from '../../server/store/store.js';
import { createTempEnv } from '../helpers/tempStore.js';
import { tamperDemoAuditEntry } from '../../scripts/demo-tamper.js';

describe('Phase 4 Task 4 — audit filtering and integrity verification', () => {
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
    await mutate(() => {}, {
      actorRole: 'test', actorId: 'fixture', action: 'PILOT_UPDATED', entityType: 'pilot', entityId: 'pl-test-1', details: {},
    });
    await mutate(() => {}, {
      actorRole: 'test', actorId: 'fixture', action: 'PROPOSAL_UPDATED', entityType: 'proposal', entityId: 'pr-test-1', details: {},
    });
  });

  afterEach(async () => {
    await env.cleanup();
  });

  it('filters audit entries by entity and remains available only to officers and validators', async () => {
    const officerToken = await token('officer', 'dept-mohua');
    const validatorToken = await token('validator', 'val-1');
    const startupToken = await token('startup', 'st-alpha');

    const filtered = await request(app).get('/api/audit?entityType=pilot&entityId=pl-test-1')
      .set('Authorization', `Bearer ${officerToken}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.total).toBe(1);
    expect(filtered.body.entries[0].action).toBe('PILOT_UPDATED');

    const validatorView = await request(app).get('/api/audit?entityType=proposal')
      .set('Authorization', `Bearer ${validatorToken}`);
    expect(validatorView.body.entries).toHaveLength(1);

    const forbidden = await request(app).get('/api/audit').set('Authorization', `Bearer ${startupToken}`);
    expect(forbidden.status).toBe(403);
  });

  it('detects a demo-tampered persisted entry without requiring a server restart', async () => {
    const officerToken = await token('officer', 'dept-mohua');
    const initial = await request(app).get('/api/audit/verify').set('Authorization', `Bearer ${officerToken}`);
    expect(initial.body.valid).toBe(true);

    const tampered = await tamperDemoAuditEntry(env.storePath);
    expect(tampered.seq).toBe(1);

    const verification = await request(app).get('/api/audit/verify').set('Authorization', `Bearer ${officerToken}`);
    expect(verification.status).toBe(200);
    expect(verification.body.valid).toBe(false);
    expect(verification.body.brokenAtSeq).toBe(1);
  });
});
