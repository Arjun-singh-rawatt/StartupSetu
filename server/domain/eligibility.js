const DPIIT_EXEMPTION_BASIS =
  'DPIIT-recognised startup — prior experience/turnover relaxed, subject to technical specification.';

export function evaluateEligibility(challenge, startup, proposal, referenceYear = new Date().getFullYear()) {
  const rules = [];
  const elig = challenge.eligibility || {};
  const exemptions = elig.exemptionsAllowed || {};
  const isDpiit = Boolean(startup.dpiitRecognised);

  // 1. Budget
  const budgetAsk = Number(proposal.budgetAsk);
  const budgetMax = Number(challenge.budgetMax);
  const budgetOk = Number.isFinite(budgetAsk) && budgetAsk > 0 && budgetAsk <= budgetMax;
  rules.push({
    ruleId: 'budget',
    label: `Budget within cap (₹${budgetMax.toLocaleString('en-IN')})`,
    status: budgetOk ? 'pass' : 'fail',
    detail: budgetOk
      ? `Proposed budget ₹${budgetAsk.toLocaleString('en-IN')} is within ceiling.`
      : `Proposed budget ₹${budgetAsk || 0} exceeds ceiling ₹${budgetMax}.`,
    exemptionBasis: null,
  });

  // 2. Required certifications (each is a separate rule row)
  const reqCerts = Array.isArray(elig.requiredCertifications) ? elig.requiredCertifications : [];
  const startupCerts = new Set((startup.certifications || []).map((c) => String(c).trim()));
  for (const cert of reqCerts) {
    const hasCert = startupCerts.has(cert);
    rules.push({
      ruleId: `cert-${cert}`,
      label: `Certification: ${cert}`,
      status: hasCert ? 'pass' : 'fail',
      detail: hasCert ? `Holds ${cert} certification.` : `Missing mandatory certification: ${cert}.`,
      exemptionBasis: null,
    });
  }

  // 3. Minimum years in operation
  const minYears = Number(elig.minYearsOperation || 0);
  const yearsOp = Math.max(0, referenceYear - Number(startup.incorporationYear || referenceYear));
  if (minYears > 0) {
    if (yearsOp >= minYears) {
      rules.push({
        ruleId: 'min-years',
        label: `Minimum ${minYears} year(s) in operation`,
        status: 'pass',
        detail: `${yearsOp} year(s) in operation (incorporated ${startup.incorporationYear}).`,
        exemptionBasis: null,
      });
    } else if (isDpiit && exemptions.dpiitWaivesExperience) {
      rules.push({
        ruleId: 'min-years',
        label: `Minimum ${minYears} year(s) in operation`,
        status: 'exempt',
        detail: `${yearsOp} year(s) in operation (< ${minYears} required), waived via DPIIT exemption.`,
        exemptionBasis: DPIIT_EXEMPTION_BASIS,
      });
    } else {
      rules.push({
        ruleId: 'min-years',
        label: `Minimum ${minYears} year(s) in operation`,
        status: 'fail',
        detail: `Only ${yearsOp} year(s) in operation; requires ${minYears} year(s).`,
        exemptionBasis: null,
      });
    }
  }

  // 4. Minimum annual turnover (in Lakhs)
  const minTurnover = Number(elig.minTurnover || 0);
  const turnover = Number(startup.annualTurnover || 0);
  if (minTurnover > 0) {
    if (turnover >= minTurnover) {
      rules.push({
        ruleId: 'min-turnover',
        label: `Minimum turnover ₹${minTurnover}L`,
        status: 'pass',
        detail: `Annual turnover ₹${turnover}L meets minimum ₹${minTurnover}L.`,
        exemptionBasis: null,
      });
    } else if (isDpiit && exemptions.dpiitWaivesTurnover) {
      rules.push({
        ruleId: 'min-turnover',
        label: `Minimum turnover ₹${minTurnover}L`,
        status: 'exempt',
        detail: `Annual turnover ₹${turnover}L (< ₹${minTurnover}L required), waived via DPIIT exemption.`,
        exemptionBasis: DPIIT_EXEMPTION_BASIS,
      });
    } else {
      rules.push({
        ruleId: 'min-turnover',
        label: `Minimum turnover ₹${minTurnover}L`,
        status: 'fail',
        detail: `Annual turnover ₹${turnover}L is below minimum ₹${minTurnover}L.`,
        exemptionBasis: null,
      });
    }
  }

  // 5. Timeline <= challenge duration
  const timelineWeeks = Number(proposal.timelineWeeks || 0);
  const maxWeeks = Number(challenge.durationWeeks || 0);
  const timelineOk = timelineWeeks > 0 && (!maxWeeks || timelineWeeks <= maxWeeks);
  rules.push({
    ruleId: 'timeline',
    label: `Delivery timeline within ${maxWeeks} weeks`,
    status: timelineOk ? 'pass' : 'fail',
    detail: timelineOk
      ? `Proposed timeline ${timelineWeeks} weeks fits within ${maxWeeks} weeks.`
      : `Proposed timeline ${timelineWeeks || 0} weeks exceeds ${maxWeeks} weeks.`,
    exemptionBasis: null,
  });

  const eligible = rules.every((r) => r.status !== 'fail');
  return { eligible, rules };
}
