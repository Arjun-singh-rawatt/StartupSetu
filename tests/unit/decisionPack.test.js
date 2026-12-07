import { describe, expect, it } from 'vitest';
import { computeDecisionPack } from '../../server/domain/decisionPack.js';

const challenge = {
  kpis: [{ id: 'kpi-1', name: 'Availability', unit: '%', baseline: 0, target: 100, direction: 'higher' }],
};
const proposal = { budgetAsk: 1000 };

function completedPilot(value = 100) {
  return {
    status: 'Completed',
    milestones: [{
      id: 'ms-1',
      name: 'Rollout',
      status: 'Validated',
      validation: { outcome: 'Validate', reasons: [], evidenceChecks: [{ matches: true }] },
      payment: null,
    }],
    kpiReadings: [{ id: 'kp-1', kpiId: 'kpi-1', value, measuredAt: '2026-12-01T00:00:00.000Z', review: { outcome: 'Supported' } }],
  };
}

describe('computeDecisionPack', () => {
  it('recommends from measured KPI and validated evidence data', () => {
    const pack = computeDecisionPack(completedPilot(110), challenge, proposal);

    expect(pack.status).toBe('Ready');
    expect(pack.recommendation.outcome).toBe('Scale');
    expect(pack.overallAchievementPct).toBe(110);
    expect(pack.evidenceIntegrity.status).toBe('Verified');
    expect(pack.budget).toEqual({ approved: 1000, released: 0, remaining: 1000 });
  });

  it('reports Insufficient data when measurements or integrity checks are absent', () => {
    const pilot = completedPilot();
    pilot.kpiReadings = [];
    pilot.milestones[0].validation.evidenceChecks = [];

    const pack = computeDecisionPack(pilot, challenge, proposal);

    expect(pack.status).toBe('Insufficient data');
    expect(pack.recommendation.outcome).toBe('Insufficient data');
    expect(pack.overallAchievementPct).toBeNull();
    expect(pack.kpis[0].achievementPct).toBeNull();
    expect(pack.evidenceIntegrity.status).toBe('Insufficient data');
  });

  it('recommends DoNotScale for a terminated pilot even when metrics are missing', () => {
    const pilot = completedPilot();
    pilot.status = 'Terminated';
    pilot.kpiReadings = [];

    const pack = computeDecisionPack(pilot, challenge, proposal);

    expect(pack.recommendation.outcome).toBe('DoNotScale');
    expect(pack.recommendation.reasons[0]).toContain('terminated');
  });
});
