import { describe, expect, it } from 'vitest';
import { answerAssistantQuestion, createAssistantAppContext, getSuggestedQuestions } from '../../src/services/assistantService.js';

const NAVIGATION = {
  officer: [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'create-challenge', label: 'Create Challenge' },
    { id: 'applicants', label: 'Applicants' },
    { id: 'pilots', label: 'Pilots' },
    { id: 'scale-catalog', label: 'Scale Catalog' },
  ],
  startup: [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'discover', label: 'Discover Challenges' },
    { id: 'my-applications', label: 'My Applications' },
    { id: 'my-pilot', label: 'My Pilot' },
    { id: 'profile', label: 'Profile' },
  ],
  evaluator: [
    { id: 'evaluation-queue', label: 'Evaluation Queue' },
    { id: 'my-evaluations', label: 'My Evaluations' },
  ],
  validator: [
    { id: 'assigned-pilots', label: 'Assigned Pilots' },
    { id: 'audit-log', label: 'Audit Log' },
  ],
};

function context(role, currentPageId) {
  return createAssistantAppContext({
    role,
    personaId: `${role}-persona`,
    currentPageId,
    navigationDestinations: NAVIGATION[role],
  });
}

describe('StartupSetu Assistant knowledge service', () => {
  it.each([
    ['officer', 'Where can I publish a challenge?', 'Create Challenge', 'Publish Challenge'],
    ['startup', 'Where can I submit milestone evidence?', 'My Pilot', 'Submit milestone for review'],
    ['evaluator', 'How do I score an eligible proposal?', 'Evaluation Queue', 'conflict-of-interest declaration'],
    ['validator', 'How do I verify submitted evidence?', 'Assigned Pilots', 'Verify hash'],
  ])('gives role-aware %s guidance', (role, question, destination, step) => {
    const answer = answerAssistantQuestion(question, context(role, NAVIGATION[role][0].id));

    expect(answer.destination.label).toBe(destination);
    expect(answer.steps.join(' ')).toContain(step);
  });

  it('uses the current page to shape navigation instructions', () => {
    const answer = answerAssistantQuestion('Where can I submit milestone evidence?', context('startup', 'dashboard'));
    expect(answer.steps[0]).toBe('From “Dashboard”, open “My Pilot”.');

    const answerOnDestination = answerAssistantQuestion('Where can I submit milestone evidence?', context('startup', 'my-pilot'));
    expect(answerOnDestination.steps[0]).toContain('You’re already on “My Pilot”');
  });

  it('does not recommend payment release to a startup', () => {
    const answer = answerAssistantQuestion('How do I release a payment?', context('startup', 'dashboard'));
    expect(answer.steps.join(' ')).toContain('Startup role cannot release a payment');
    expect(answer.destination.id).toBe('my-pilot');
  });

  it('does not return validator actions to a startup and says when guidance is unknown', () => {
    const answer = answerAssistantQuestion('How do I validate a milestone?', context('startup', 'dashboard'));
    expect(answer.destination).toBeNull();
    expect(answer.text).toContain('I don’t have verified steps');
    expect(answer.text).not.toContain('Assigned Pilots');
  });

  it('offers suggestions from the current role only', () => {
    expect(getSuggestedQuestions(context('validator', 'assigned-pilots'))).toContain('How do I verify submitted evidence?');
    expect(getSuggestedQuestions(context('validator', 'assigned-pilots'))).not.toContain('Where can I publish a challenge?');
  });
});
