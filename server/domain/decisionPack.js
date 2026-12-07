import { computeKpiAchievement } from './kpi.js';

const ACCEPTED_MILESTONE_STATUSES = new Set(['Validated', 'PaymentReleased']);

function latestReading(readings) {
  return [...readings].sort((left, right) => {
    const leftTime = Date.parse(left.measuredAt || left.recordedAt || '') || 0;
    const rightTime = Date.parse(right.measuredAt || right.recordedAt || '') || 0;
    return leftTime - rightTime;
  }).at(-1) || null;
}

export function computeDecisionPack(pilot, challenge, proposal) {
  const milestones = pilot?.milestones || [];
  const readings = pilot?.kpiReadings || [];
  const kpis = challenge?.kpis || [];
  const kpiOutcomes = kpis.map((kpi) => {
    const matching = readings.filter((reading) => reading.kpiId === kpi.id);
    const latest = latestReading(matching);
    return {
      id: kpi.id,
      name: kpi.name,
      unit: kpi.unit,
      baseline: kpi.baseline,
      target: kpi.target,
      value: latest?.value ?? null,
      measuredAt: latest?.measuredAt || latest?.recordedAt || null,
      achievementPct: latest ? computeKpiAchievement(kpi, latest.value) : null,
      validatorOutcomes: matching.map((reading) => reading.review?.outcome).filter(Boolean),
    };
  });

  const validations = milestones.map((milestone) => ({
    milestoneId: milestone.id,
    milestone: milestone.name,
    status: milestone.status,
    outcome: milestone.validation?.outcome || null,
    reasons: milestone.validation?.reasons || [],
  }));
  const evidenceChecks = milestones.flatMap((milestone) => milestone.validation?.evidenceChecks || []);
  const hasMissingIntegrityData = milestones.some((milestone) => !Array.isArray(milestone.validation?.evidenceChecks)
    || milestone.validation.evidenceChecks.length === 0);
  const hasIntegrityMismatch = evidenceChecks.some((check) => check.matches !== true);
  const integrityStatus = hasIntegrityMismatch
    ? 'Mismatch'
    : hasMissingIntegrityData
      ? 'Insufficient data'
      : 'Verified';

  const achieved = kpiOutcomes.map((kpi) => kpi.achievementPct).filter((value) => value !== null);
  const overallAchievementPct = kpiOutcomes.length > 0 && achieved.length === kpiOutcomes.length
    ? Math.round((achieved.reduce((sum, value) => sum + value, 0) / achieved.length) * 10) / 10
    : null;
  const approvedBudget = Number.isFinite(Number(proposal?.budgetAsk))
    ? Number(proposal.budgetAsk) + (Number(pilot?.extensionBudget) || 0)
    : null;
  const releasedBudget = milestones.reduce((sum, milestone) => sum + (Number(milestone.payment?.amount) || 0), 0);
  const allMilestonesValidated = milestones.length > 0 && milestones.every((milestone) => ACCEPTED_MILESTONE_STATUSES.has(milestone.status));

  const missing = [];
  if (kpiOutcomes.length === 0) missing.push('The challenge has no KPI definitions.');
  if (kpiOutcomes.some((kpi) => kpi.achievementPct === null)) missing.push('One or more challenge KPIs have no measured reading.');
  if (milestones.length === 0) missing.push('The pilot has no milestones.');
  if (pilot?.status !== 'Terminated' && !allMilestonesValidated) missing.push('Not all pilot milestones have been validated.');
  if (hasMissingIntegrityData && pilot?.status !== 'Terminated') missing.push('One or more milestone evidence integrity checks are missing.');
  if (approvedBudget === null) missing.push('The approved budget is unavailable.');

  const risks = [...missing];
  for (const kpi of kpiOutcomes) {
    if (kpi.achievementPct !== null && kpi.achievementPct < 100) {
      risks.push(`${kpi.name} is below target (${kpi.achievementPct}% achievement).`);
    }
    if (kpi.validatorOutcomes.includes('Not supported')) {
      risks.push(`${kpi.name} has a validator finding marked Not supported.`);
    }
  }
  if (hasIntegrityMismatch) risks.push('At least one evidence integrity check reports a mismatch.');
  if (approvedBudget !== null && releasedBudget > approvedBudget) risks.push('Released payments exceed the approved budget.');
  for (const validation of validations) {
    for (const reason of validation.reasons) risks.push(`${validation.milestone}: ${reason}`);
  }

  let outcome;
  let reasons;
  if (pilot?.status === 'Terminated') {
    outcome = 'DoNotScale';
    reasons = ['The pilot was terminated. Scaling is not recommended.'];
  } else if (missing.length > 0) {
    outcome = 'Insufficient data';
    reasons = missing;
  } else if (hasIntegrityMismatch || kpiOutcomes.some((kpi) => kpi.validatorOutcomes.includes('Not supported')) || releasedBudget > approvedBudget) {
    outcome = 'DoNotScale';
    reasons = risks.filter((risk) => /mismatch|Not supported|exceed/i.test(risk));
  } else if (overallAchievementPct >= 100) {
    outcome = 'Scale';
    reasons = ['All challenge KPIs are measured and the average achievement meets or exceeds target.'];
  } else if (overallAchievementPct >= 70) {
    outcome = 'Extend';
    reasons = ['Measured KPI achievement is promising but remains below target.'];
  } else {
    outcome = 'DoNotScale';
    reasons = ['Measured KPI achievement is materially below target.'];
  }

  return {
    status: outcome === 'Insufficient data' ? 'Insufficient data' : 'Ready',
    recommendation: { outcome, reasons },
    overallAchievementPct,
    kpis: kpiOutcomes,
    milestones: { validated: milestones.filter((milestone) => ACCEPTED_MILESTONE_STATUSES.has(milestone.status)).length, total: milestones.length },
    evidenceIntegrity: { status: integrityStatus, checked: evidenceChecks.length, mismatches: evidenceChecks.filter((check) => check.matches !== true).length },
    budget: { approved: approvedBudget, released: releasedBudget, remaining: approvedBudget === null ? null : approvedBudget - releasedBudget },
    validations,
    risks: [...new Set(risks)],
  };
}
