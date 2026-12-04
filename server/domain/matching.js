import crypto from 'node:crypto';
import { getConfig } from '../config.js';

export function computeCompositeScore(subScores, weights = getConfig().aiWeights) {
  const cap = Number(subScores?.capability ?? 0);
  const rel = Number(subScores?.relevance ?? 0);
  const inn = Number(subScores?.innovation ?? 0);
  const suit = Number(subScores?.suitability ?? 0);

  const composite =
    cap * weights.capability +
    rel * weights.relevance +
    inn * weights.innovation +
    suit * weights.suitability;

  return Math.round(composite * 100) / 100;
}

export function computeMatchInputHash(challenge, startup, proposal) {
  const payload = JSON.stringify({
    challenge: {
      id: challenge.id,
      problem: challenge.problem,
      kpis: challenge.kpis,
    },
    startup: {
      id: startup.id,
      profileText: startup.profileText,
      sectors: startup.sectors,
      priorGovWork: startup.priorGovWork,
    },
    proposal: {
      id: proposal.id,
      solutionTitle: proposal.solutionTitle,
      proposedSolution: proposal.proposedSolution,
      budgetAsk: proposal.budgetAsk,
      timelineWeeks: proposal.timelineWeeks,
    },
  });
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 16);
}

export function getAverageEvaluatorScore(evaluations = []) {
  if (!Array.isArray(evaluations) || evaluations.length === 0) return null;
  const sum = evaluations.reduce((acc, ev) => acc + Number(ev.total || 0), 0);
  return Math.round((sum / evaluations.length) * 100) / 100;
}

export function rankEligibleProposals(proposals) {
  const eligible = proposals.filter((p) => p.eligibility?.eligible);
  return [...eligible].sort((a, b) => {
    const scoreA = a.aiMatch?.composite ?? 0;
    const scoreB = b.aiMatch?.composite ?? 0;
    if (scoreB !== scoreA) return scoreB - scoreA;
    const evalA = getAverageEvaluatorScore(a.evaluations) ?? 0;
    const evalB = getAverageEvaluatorScore(b.evaluations) ?? 0;
    return evalB - evalA;
  });
}
