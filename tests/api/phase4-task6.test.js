import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { clearStoreCache } from '../../server/store/store.js';
import { verifyAuditChain } from '../../server/domain/auditChain.js';
import { tamperDemoAuditEntry } from '../../scripts/demo-tamper.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 4 Task 6 — cross-role completion, scale, adoption, audit, and N12-N14', () => {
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

  it('completes steps 8-10 across roles and persists the catalog, adoption, and audit records', async () => {
    const store = JSON.parse(await fs.readFile(env.storePath, 'utf8'));
    const pilot = store.pilots.find((item) => item.id === 'pl-active-1');
    pilot.status = 'Active';
    pilot.milestones = pilot.milestones.map((milestone) => ({
      ...milestone,
      status: 'Validated',
      validation: { outcome: 'Validate', by: 'val-1', reasons: [], evidenceChecks: [{ evidenceId: 'checked', matches: true }] },
    }));
    await fs.writeFile(env.storePath, JSON.stringify(store, null, 2), 'utf8');
    clearStoreCache();

    const mohua = await token('officer', 'dept-mohua');
    const jalShakti = await token('officer', 'dept-jal');
    const startup = await token('startup', 'st-alpha');
    const validator = await token('validator', 'val-1');

    const complete = await request(app).post('/api/pilots/pl-active-1/complete')
      .set('Authorization', `Bearer ${mohua}`).send({});
    expect(complete.status).toBe(200);
    const startupCompletedRefresh = await request(app).get('/api/pilots/pl-active-1').set('Authorization', `Bearer ${startup}`);
    expect(startupCompletedRefresh.body.pilot.status).toBe('Completed');

    const scaled = await request(app).post('/api/pilots/pl-active-1/decision')
      .set('Authorization', `Bearer ${mohua}`)
      .send({ outcome: 'Scale', justification: 'Validated KPI outcomes support reuse by other urban departments.' });
    expect(scaled.status).toBe(200);
    const startupDecisionRefresh = await request(app).get('/api/pilots/pl-active-1').set('Authorization', `Bearer ${startup}`);
    expect(startupDecisionRefresh.body.pilot.decision.outcome).toBe('Scale');

    const jalCatalog = await request(app).get('/api/catalog').set('Authorization', `Bearer ${jalShakti}`);
    const entry = jalCatalog.body.entries.find((item) => item.pilotId === 'pl-active-1');
    expect(entry).toBeTruthy();
    expect(entry.kpiOutcomes.length).toBeGreaterThan(0);
    const adoption = await request(app).post(`/api/catalog/${entry.id}/adoption-requests`)
      .set('Authorization', `Bearer ${jalShakti}`)
      .send({ note: 'We want to reuse the validated telemetry model for water infrastructure monitoring.' });
    expect(adoption.status).toBe(201);

    const ownerRefresh = await request(app).get('/api/catalog/adoption-requests').set('Authorization', `Bearer ${mohua}`);
    expect(ownerRefresh.body.requests[0].status).toBe('Requested');
    const acknowledged = await request(app).post(`/api/catalog/adoption-requests/${adoption.body.request.id}/acknowledge`)
      .set('Authorization', `Bearer ${mohua}`).send({});
    expect(acknowledged.status).toBe(200);
    const requesterRefresh = await request(app).get('/api/catalog/adoption-requests').set('Authorization', `Bearer ${jalShakti}`);
    expect(requesterRefresh.body.requests[0].status).toBe('Acknowledged');

    const auditBeforeRestart = await request(app).get('/api/audit/verify').set('Authorization', `Bearer ${validator}`);
    expect(auditBeforeRestart.body.valid).toBe(true);
    const auditTrail = await request(app).get('/api/audit?entityType=pilot&entityId=pl-active-1').set('Authorization', `Bearer ${mohua}`);
    expect(auditTrail.body.entries.map((item) => item.action)).toContain('PILOT_DECISION_RECORDED');
    expect(auditTrail.body.entries.map((item) => item.action)).toContain('PILOT_COMPLETED');

    const tamperedCopy = path.join(os.tmpdir(), `startupsetu-audit-${Date.now()}.json`);
    await fs.copyFile(env.storePath, tamperedCopy);
    try {
      await tamperDemoAuditEntry(tamperedCopy);
      const tampered = JSON.parse(await fs.readFile(tamperedCopy, 'utf8'));
      expect(verifyAuditChain(tampered.auditLog).valid).toBe(false);
      expect(verifyAuditChain(tampered.auditLog).brokenAtSeq).toBe(1);
    } finally {
      await fs.rm(tamperedCopy, { force: true });
    }

    clearStoreCache();
    app = createApp();
    const restartedCatalog = await request(app).get('/api/catalog').set('Authorization', `Bearer ${jalShakti}`);
    expect(restartedCatalog.body.entries.some((item) => item.id === entry.id)).toBe(true);
    const restartedRequests = await request(app).get('/api/catalog/adoption-requests').set('Authorization', `Bearer ${mohua}`);
    expect(restartedRequests.body.requests[0].status).toBe('Acknowledged');
    const restartedPilot = await request(app).get('/api/pilots/pl-active-1').set('Authorization', `Bearer ${startup}`);
    expect(restartedPilot.body.pilot.decision.catalogEntryId).toBe(entry.id);
    const auditAfterRestart = await request(app).get('/api/audit/verify').set('Authorization', `Bearer ${validator}`);
    expect(auditAfterRestart.body.valid).toBe(true);
  });

  it('covers N12-N14: decision before validation, payment after termination, and forged demo token', async () => {
    const store = JSON.parse(await fs.readFile(env.storePath, 'utf8'));
    const pilot = store.pilots.find((item) => item.id === 'pl-active-1');
    pilot.status = 'Completed';
    pilot.milestones[0].status = 'Validated';
    pilot.milestones[0].validation = { outcome: 'Validate', evidenceChecks: [{ matches: true }] };
    pilot.milestones[1].status = 'Pending';
    await fs.writeFile(env.storePath, JSON.stringify(store, null, 2), 'utf8');
    clearStoreCache();

    const officer = await token('officer', 'dept-mohua');
    const earlyDecision = await request(app).post('/api/pilots/pl-active-1/decision')
      .set('Authorization', `Bearer ${officer}`)
      .send({ outcome: 'DoNotScale', justification: 'Premature decision test.' });
    expect(earlyDecision.status).toBe(409);
    expect(earlyDecision.body.code).toBe('MILESTONES_NOT_VALIDATED');

    const activeStore = JSON.parse(await fs.readFile(env.storePath, 'utf8'));
    activeStore.pilots.find((item) => item.id === 'pl-active-1').status = 'Active';
    await fs.writeFile(env.storePath, JSON.stringify(activeStore, null, 2), 'utf8');
    clearStoreCache();
    await request(app).post('/api/pilots/pl-active-1/terminate')
      .set('Authorization', `Bearer ${officer}`).send({ reason: 'N13 test termination.' }).expect(200);
    const terminatedPayment = await request(app).post('/api/pilots/pl-active-1/milestones/ms-2/payment')
      .set('Authorization', `Bearer ${officer}`).send({});
    expect(terminatedPayment.status).toBe(409);
    expect(terminatedPayment.body.code).toBe('PILOT_TERMINATED');

    const forged = await request(app).get('/api/demo/me').set('Authorization', 'Bearer forged.payload');
    expect(forged.status).toBe(401);
  });
});
