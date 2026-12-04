import { describe, it, expect } from 'vitest';
import { evaluateEligibility } from '../../server/domain/eligibility.js';
import { computeCompositeScore } from '../../server/domain/matching.js';

const baseChallenge = {
  budgetMax: 4500000,
  durationWeeks: 16,
  eligibility: {
    requiredCertifications: ['ISO-9001', 'CERT-IN'],
    minYearsOperation: 2,
    minTurnover: 50,
    exemptionsAllowed: { dpiitWaivesExperience: true, dpiitWaivesTurnover: true },
  },
};

describe('Unit — Eligibility & Composite Scoring', () => {
  it('passes strong startup A on all rules', () => {
    const startupA = {
      dpiitRecognised: true,
      incorporationYear: 2021,
      annualTurnover: 240,
      certifications: ['ISO-9001', 'CERT-IN'],
    };
    const res = evaluateEligibility(baseChallenge, startupA, { budgetAsk: 3000000, timelineWeeks: 12 }, 2026);
    expect(res.eligible).toBe(true);
    expect(res.rules.every((r) => r.status === 'pass')).toBe(true);
  });

  it('marks startup B eligible only via DPIIT exemption with basis', () => {
    const startupB = {
      dpiitRecognised: true,
      incorporationYear: 2025,
      annualTurnover: 18,
      certifications: ['ISO-9001', 'CERT-IN'],
    };
    const res = evaluateEligibility(baseChallenge, startupB, { budgetAsk: 2500000, timelineWeeks: 12 }, 2026);
    expect(res.eligible).toBe(true);
    const exempt = res.rules.filter((r) => r.status === 'exempt');
    expect(exempt).toHaveLength(2);
    expect(exempt[0].exemptionBasis).toContain('DPIIT');
  });

  it('flags startup C ineligible for missing mandatory certification', () => {
    const startupC = {
      dpiitRecognised: false,
      incorporationYear: 2020,
      annualTurnover: 190,
      certifications: ['ISO-9001'],
    };
    const res = evaluateEligibility(baseChallenge, startupC, { budgetAsk: 2500000, timelineWeeks: 12 }, 2026);
    expect(res.eligible).toBe(false);
    const failed = res.rules.find((r) => r.ruleId === 'cert-CERT-IN');
    expect(failed.status).toBe('fail');
  });

  it('fails budget and timeline overruns even for DPIIT startups', () => {
    const startupA = {
      dpiitRecognised: true,
      incorporationYear: 2021,
      annualTurnover: 240,
      certifications: ['ISO-9001', 'CERT-IN'],
    };
    const res = evaluateEligibility(baseChallenge, startupA, { budgetAsk: 9000000, timelineWeeks: 30 }, 2026);
    expect(res.eligible).toBe(false);
    expect(res.rules.find((r) => r.ruleId === 'budget').status).toBe('fail');
    expect(res.rules.find((r) => r.ruleId === 'timeline').status).toBe('fail');
  });

  it('computes weighted composite score in code', () => {
    const score = computeCompositeScore({ capability: 80, relevance: 90, innovation: 60, suitability: 70 });
    // 80*.35 + 90*.30 + 60*.15 + 70*.20 = 28 + 27 + 9 + 14 = 78
    expect(score).toBe(78);
  });
});
