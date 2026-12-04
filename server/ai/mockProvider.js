export function mockBuildChallenge({ promptText, sector }) {
  return {
    title: promptText ? String(promptText).slice(0, 80) : 'Smart Municipal Pilot Challenge',
    problem: promptText || 'Need real-time field telemetry and automated SLA alerts.',
    sector: sector || 'Urban Water',
    budgetMax: 4500000,
    durationWeeks: 16,
    kpis: [
      { id: 'kpi-m1', name: 'Sensor Uptime', unit: '%', baseline: 80, target: 98, direction: 'higher' },
      { id: 'kpi-m2', name: 'Alert Lead Time', unit: 'minutes', baseline: 10, target: 45, direction: 'higher' },
    ],
    suggestedEligibility: {
      requiredCertifications: ['ISO-9001', 'CERT-IN'],
      minYearsOperation: 2,
      minTurnover: 50,
      dpiitWaivesExperience: true,
      dpiitWaivesTurnover: true,
    },
    suggestedMilestones: [
      { name: 'Hardware Deployment', amount: 1500000, dueWeek: 4 },
      { name: 'Live Telemetry Calibration', amount: 1500000, dueWeek: 10 },
      { name: 'Final Acceptance', amount: 1500000, dueWeek: 16 },
    ],
  };
}

export function mockMatchProposal({ startup, proposal }) {
  const id = startup.id;
  const quote = String(proposal.proposedSolution || startup.profileText || '').slice(0, 60);

  if (id === 'st-alpha') {
    return {
      subScores: { capability: 92, relevance: 90, innovation: 82, suitability: 86 },
      rationale: {
        capability: `Strong prior government track record (${startup.priorGovWork} deployments) supporting "${quote}".`,
        relevance: `Directly addresses problem statement with "${proposal.solutionTitle}".`,
        innovation: 'Uses predictive ultrasonic telemetry.',
        suitability: `Budget ₹${proposal.budgetAsk} and ${proposal.timelineWeeks}-week schedule align well.`,
      },
      risks: ['Monitor monsoon battery autonomy.'],
      clarifyingQuestions: ['Share sensor calibration certificates at M1.'],
    };
  }

  if (id === 'st-beta') {
    return {
      subScores: { capability: 72, relevance: 84, innovation: 88, suitability: 74 },
      rationale: {
        capability: `Early-stage DPIIT startup (${startup.incorporationYear}) proposing "${quote}".`,
        relevance: `High domain fit via "${proposal.solutionTitle}".`,
        innovation: 'Novel low-cost LoRaWAN architecture.',
        suitability: 'Requires close milestone 1 field verification.',
      },
      risks: ['No prior government deployments; DPIIT exemption applied for experience/turnover.'],
      clarifyingQuestions: ['Confirm field support team availability in target ward.'],
    };
  }

  return {
    subScores: { capability: 80, relevance: 78, innovation: 76, suitability: 80 },
    rationale: {
      capability: `Established team (${startup.teamSize}) proposing "${quote}".`,
      relevance: `Covers core requirements via "${proposal.solutionTitle}".`,
      innovation: 'Standard modular sensor stack.',
      suitability: 'Within budget and timeline constraints.',
    },
    risks: ['Verify integration with municipal dashboard.'],
    clarifyingQuestions: ['Clarify data export API format.'],
  };
}
