function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

export function fallbackBuildChallenge({ promptText, sector }) {
  const clean = String(promptText || 'Municipal Pilot Challenge').trim();
  const shortTitle = clean.length > 72 ? `${clean.slice(0, 69)}...` : clean;
  return {
    title: shortTitle || 'Smart Public Service Pilot',
    problem: `${clean}. Current manual monitoring causes delayed response and lacks auditable field KPIs.`,
    sector: sector || 'Urban Governance',
    budgetMax: 4000000,
    durationWeeks: 16,
    kpis: [
      { id: 'kpi-1', name: 'Service Uptime', unit: '%', baseline: 82, target: 98, direction: 'higher' },
      { id: 'kpi-2', name: 'Response Latency', unit: 'minutes', baseline: 60, target: 15, direction: 'lower' },
    ],
    suggestedEligibility: {
      requiredCertifications: ['ISO-9001'],
      minYearsOperation: 2,
      minTurnover: 50,
      dpiitWaivesExperience: true,
      dpiitWaivesTurnover: true,
    },
    suggestedMilestones: [
      { name: 'Pilot Setup & Field Deployment', amount: 1500000, dueWeek: 4 },
      { name: 'Live Telemetry & Mid-Pilot Review', amount: 1500000, dueWeek: 10 },
      { name: 'Final SLA Sign-off & Handover', amount: 1000000, dueWeek: 16 },
    ],
  };
}

export function fallbackMatchProposal({ challenge, startup, proposal }) {
  const challengeTokens = new Set(tokenize(`${challenge.title} ${challenge.problem} ${challenge.sector}`));
  const startupText = `${startup.profileText || ''} ${(startup.sectors || []).join(' ')} ${proposal.solutionTitle || ''} ${proposal.proposedSolution || ''}`;
  const startupTokens = tokenize(startupText);
  const overlap = startupTokens.filter((t) => challengeTokens.has(t));
  const uniqueOverlap = [...new Set(overlap)];

  const relScore = Math.min(92, 55 + uniqueOverlap.length * 7);
  const capScore = Math.min(94, 58 + Number(startup.priorGovWork || 0) * 10 + (startup.teamSize > 15 ? 10 : 4));
  const innScore = Math.min(88, 62 + (startup.dpiitRecognised ? 12 : 4));
  const budgetRatio = Number(proposal.budgetAsk || 0) / Math.max(1, Number(challenge.budgetMax || 1));
  const suitScore = budgetRatio <= 0.85 ? 84 : budgetRatio <= 1 ? 74 : 50;

  const snippet = String(proposal.proposedSolution || startup.profileText || 'proposed approach').slice(0, 80);

  return {
    subScores: {
      capability: capScore,
      relevance: relScore,
      innovation: innScore,
      suitability: suitScore,
    },
    rationale: {
      capability: `Fallback scoring: ${startup.name} reports team size ${startup.teamSize || 'N/A'} and ${startup.priorGovWork || 0} prior gov projects.`,
      relevance: `Fallback scoring: matched terms [${uniqueOverlap.slice(0, 4).join(', ') || 'domain'}] from "${snippet}".`,
      innovation: `Fallback scoring: ${startup.dpiitRecognised ? 'DPIIT-recognised innovator' : 'Established solution provider'} proposing "${proposal.solutionTitle}".`,
      suitability: `Fallback scoring: budget ask ₹${Number(proposal.budgetAsk || 0).toLocaleString('en-IN')} over ${proposal.timelineWeeks} weeks.`,
    },
    risks: [
      startup.priorGovWork > 0 ? 'Verify field SLA continuity during peak load.' : 'First-time government pilot; closely monitor milestone 1.',
    ],
    clarifyingQuestions: [
      'Confirm calibration schedule and field maintenance SLA for ward-level deployment.',
    ],
  };
}
