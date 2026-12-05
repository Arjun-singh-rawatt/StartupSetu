import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/index.js';
import { mutate } from '../../server/store/store.js';
import { createTempEnv } from '../helpers/tempStore.js';

describe('Phase 3 Task 5 — payments and pilot termination', () => {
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

  it('blocks payment before validation and exposes released payments to the startup', async () => {
    const officerToken = await token('officer', 'dept-mohua');
    const otherOfficerToken = await token('officer', 'dept-jal');
    const startupToken = await token('startup', 'st-alpha');
    const paymentUrl = '/api/pilots/pl-active-1/milestones/ms-1/payment';

    const beforeValidation = await request(app).post(paymentUrl).set('Authorization', `Bearer ${officerToken}`).send({});
    expect(beforeValidation.status).toBe(409);
    expect(beforeValidation.body.code).toBe('MILESTONE_NOT_VALIDATED');

    await mutate((draft) => {
      draft.pilots.find((pilot) => pilot.id === 'pl-active-1').milestones.find((milestone) => milestone.id === 'ms-2').status = 'Validated';
    }, {
      actorRole: 'test', actorId: 'fixture', action: 'TEST_FIXTURE_VALIDATION', entityType: 'milestone', entityId: 'ms-2',
    });

    const released = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-2/payment')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ releasedBy: 'forged-actor', amount: 1, ref: 'FORGED' });
    expect(released.status).toBe(200);
    expect(released.body.payment.amount).toBe(1450000);
    expect(released.body.payment.releasedBy).toBe('dept-mohua');
    expect(released.body.payment.ref).not.toBe('FORGED');

    const duplicate = await request(app).post('/api/pilots/pl-active-1/milestones/ms-2/payment').set('Authorization', `Bearer ${officerToken}`).send({});
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe('PAYMENT_ALREADY_RELEASED');

    const crossDepartment = await request(app).post(paymentUrl).set('Authorization', `Bearer ${otherOfficerToken}`).send({});
    expect(crossDepartment.status).toBe(404);

    const startupRefresh = await request(app).get('/api/pilots/pl-active-1').set('Authorization', `Bearer ${startupToken}`);
    const pilot = startupRefresh.body.pilot;
    expect(pilot.milestones.find((milestone) => milestone.id === 'ms-2').payment.ref).toBe(released.body.payment.ref);
    expect(pilot.milestones.find((milestone) => milestone.id === 'ms-2').status).toBe('PaymentReleased');
  });

  it('requires a termination reason and blocks payments after termination', async () => {
    const officerToken = await token('officer', 'dept-mohua');
    const startupToken = await token('startup', 'st-alpha');

    const missingReason = await request(app).post('/api/pilots/pl-active-1/terminate').set('Authorization', `Bearer ${officerToken}`).send({ reason: '  ' });
    expect(missingReason.status).toBe(400);
    expect(missingReason.body.code).toBe('REASON_REQUIRED');

    const terminated = await request(app)
      .post('/api/pilots/pl-active-1/terminate')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ reason: 'Pilot evidence did not meet the deployment safety criteria.' });
    expect(terminated.status).toBe(200);
    expect(terminated.body.pilot.status).toBe('Terminated');

    const payment = await request(app)
      .post('/api/pilots/pl-active-1/milestones/ms-2/payment')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({});
    expect(payment.status).toBe(409);
    expect(payment.body.code).toBe('PILOT_TERMINATED');

    const startupRefresh = await request(app).get('/api/pilots/pl-active-1').set('Authorization', `Bearer ${startupToken}`);
    expect(startupRefresh.body.pilot.termination.reason).toBe('Pilot evidence did not meet the deployment safety criteria.');
    expect(startupRefresh.body.pilot.milestones.find((milestone) => milestone.id === 'ms-2').payment).toBeNull();
  });
});
