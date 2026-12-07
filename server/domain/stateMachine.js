import { AppError } from '../middleware/errors.js';

const CHALLENGE_TRANSITIONS = {
  Draft: ['Published'],
  Published: ['PilotStage', 'Closed'],
  PilotStage: ['Closed'],
  Closed: [],
};

const PROPOSAL_TRANSITIONS = {
  Submitted: ['Ineligible', 'Eligible'],
  Ineligible: ['Eligible', 'Rejected'],
  Eligible: ['UnderEvaluation', 'Evaluated', 'Ineligible', 'Rejected'],
  UnderEvaluation: ['Evaluated', 'Rejected'],
  Evaluated: ['Shortlisted', 'Selected', 'NotSelected', 'Rejected'],
  Shortlisted: ['Selected', 'NotSelected', 'Rejected'],
  Selected: [],
  NotSelected: [],
  Rejected: [],
};

const PILOT_TRANSITIONS = {
  Active: ['Completed', 'Terminated'],
  Completed: ['Active', 'Decided'],
  Terminated: ['Decided'],
  Decided: [],
};

const MILESTONE_TRANSITIONS = {
  Pending: ['Submitted', 'Rejected'],
  Submitted: ['ChangesRequested', 'Validated', 'Rejected'],
  ChangesRequested: ['Submitted', 'Rejected'],
  Validated: ['PaymentReleased'],
  PaymentReleased: [],
  Rejected: [],
};

function assertValid(map, entityName, from, to) {
  const allowed = map[from];
  if (!allowed || !allowed.includes(to)) {
    throw new AppError(
      409,
      'INVALID_TRANSITION',
      `Invalid ${entityName} transition from '${from}' to '${to}'`
    );
  }
}

export function transitionChallenge(challenge, to) {
  assertValid(CHALLENGE_TRANSITIONS, 'challenge', challenge.status, to);
  challenge.status = to;
}

export function transitionProposal(proposal, to) {
  assertValid(PROPOSAL_TRANSITIONS, 'proposal', proposal.status, to);
  proposal.status = to;
}

export function transitionPilot(pilot, to) {
  assertValid(PILOT_TRANSITIONS, 'pilot', pilot.status, to);
  pilot.status = to;
}

export function transitionMilestone(milestone, to) {
  assertValid(MILESTONE_TRANSITIONS, 'milestone', milestone.status, to);
  milestone.status = to;
}
