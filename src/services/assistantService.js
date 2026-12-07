const ROLE_LABELS = {
  officer: 'Government Officer',
  startup: 'Startup',
  evaluator: 'Technical Evaluator',
  validator: 'Independent Validator',
  admin: 'Administrator',
};

const ROLE_WORKFLOWS = {
  officer: 'Publish a challenge → review applicants → run a pilot → record a scale decision.',
  startup: 'Find a challenge → apply → submit pilot evidence and KPIs → review payment records.',
  evaluator: 'Review eligible proposals → score the rubric → record the conflict-of-interest declaration.',
  validator: 'Review submitted milestones → verify evidence integrity and KPIs → record a review outcome.',
};

const ROLE_GUIDANCE = {
  officer: [
    {
      id: 'publish-challenge',
      matches: ['publish a challenge', 'create a challenge', 'new challenge', 'post a challenge'],
      destinationId: 'create-challenge',
      steps: [
        'Complete the challenge problem, budget, eligibility, KPI, and milestone details.',
        'Review the draft, then select “Publish Challenge”.',
      ],
      why: 'A published challenge becomes available to startup personas for applications.',
    },
    {
      id: 'select-startup',
      matches: ['select a startup', 'choose a startup', 'review applicants', 'shortlist'],
      destinationId: 'applicants',
      steps: [
        'Choose your challenge and review eligible proposals and evaluator scores.',
        'Select “Shortlist” for proposals to consider.',
        'Select a startup. Add a justification if your selection overrides the AI ranking.',
      ],
      why: 'The officer makes the final selection; AI matching is advisory.',
    },
    {
      id: 'release-payment',
      matches: ['release payment', 'release a payment', 'pay a milestone', 'payment release'],
      destinationId: 'pilots',
      steps: [
        'Open the pilot and find a milestone the Validator has marked “Validated”.',
        'Select “Release milestone payment” for that milestone.',
      ],
      why: 'Only validated milestones can be released. This prototype records a simulated ledger entry; it does not transfer funds.',
    },
    {
      id: 'scale-pilot',
      matches: ['scale a pilot', 'scale decision', 'record scale', 'complete pilot', 'scale catalog'],
      destinationId: 'pilots',
      steps: [
        'Open the pilot after every milestone has been validated.',
        'Select “Complete pilot”, review the Decision Pack, and choose an outcome.',
        'For Scale, enter the required justification and select “Record decision”.',
        'Open “Scale Catalog” to review the solution or handle adoption requests.',
      ],
      why: 'A Scale decision records the result and adds the validated solution to the catalog.',
    },
    {
      id: 'acknowledge-adoption',
      matches: ['adoption request', 'acknowledge adoption', 'reuse request'],
      destinationId: 'scale-catalog',
      steps: [
        'Open the catalog entry and review the requesting department’s intended use.',
        'Select “Acknowledge” on the request.',
      ],
      why: 'The owning department records its response to another department’s reuse request.',
    },
  ],
  startup: [
    {
      id: 'apply-challenge',
      matches: ['apply for a challenge', 'apply to a challenge', 'submit an application', 'submit a proposal'],
      destinationId: 'discover',
      steps: [
        'Choose an open challenge and select “Apply”.',
        'Enter a solution title, technical approach, budget ask, and timeline.',
        'Select “Submit Proposal”. You can follow the decision in “My Applications”.',
      ],
      why: 'The server checks eligibility when the proposal is submitted and records any exemption or failure reasons.',
    },
    {
      id: 'submit-milestone-evidence',
      matches: ['submit milestone evidence', 'milestone evidence', 'upload evidence', 'submit evidence', 'evidence for a milestone'],
      destinationId: 'my-pilot',
      steps: [
        'Open your active pilot and find the current milestone.',
        'Choose the required files and select “Upload”.',
        'Enter a KPI reading, link it to the evidence, and select “Save KPI reading”.',
        'Add a submission note, then select “Submit milestone for review”.',
      ],
      why: 'The Validator reviews the submitted files and KPI readings before an officer can release a milestone payment.',
    },
    {
      id: 'check-pilot-status',
      matches: ['pilot status', 'check my pilot', 'pilot progress', 'milestone status'],
      destinationId: 'my-pilot',
      steps: [
        'Choose “My Pilot” to see your pilot and milestone statuses.',
        'Open a milestone to review Validator feedback, KPI progress, and submission history.',
      ],
      why: 'The page reads the latest status from the server, including changes made by other roles.',
    },
    {
      id: 'payment-role-boundary',
      matches: ['release payment', 'release a payment', 'release milestone payment', 'pay a milestone'],
      destinationId: 'my-pilot',
      steps: [
        'The Startup role cannot release a payment. That action belongs to the Government Officer after milestone validation.',
        'To check a recorded release, open “My Pilot” and review the “Payment ledger”.',
      ],
      why: 'Role permissions stay in force in the app. Payment entries in this prototype are simulated and do not transfer funds.',
    },
    {
      id: 'check-payment-status',
      matches: ['payment status', 'payment ledger', 'payments received', 'receive payment', 'when will i receive payment', 'payment received'],
      destinationId: 'my-pilot',
      steps: [
        'Open “My Pilot” and find the “Payment ledger” for your pilot.',
        'Check each released milestone and its recorded amount and reference.',
      ],
      why: 'A ledger entry appears after the Officer releases a validated milestone. Payment entries are simulated in this prototype; no money is transferred.',
    },
    {
      id: 'startup-profile',
      matches: ['startup profile', 'edit my profile', 'profile details'],
      destinationId: 'profile',
      steps: ['Review or update your startup profile details, then save your changes.'],
      why: 'Challenge eligibility uses the startup profile information stored by the server.',
    },
  ],
  evaluator: [
    {
      id: 'evaluate-proposal',
      matches: ['evaluate a proposal', 'evaluate proposals', 'score a proposal', 'score an eligible proposal', 'score eligible proposals', 'evaluation queue', 'scoring rubric', 'score eligible'],
      destinationId: 'evaluation-queue',
      steps: [
        'Open an eligible proposal in “Evaluation Queue”.',
        'Enter scores for each rubric criterion and add evaluation comments.',
        'Confirm the conflict-of-interest declaration, then submit the evaluation.',
      ],
      why: 'Only eligible proposals enter the evaluation queue. Your submitted score and comments are visible to the Officer.',
    },
    {
      id: 'my-evaluations',
      matches: ['my evaluations', 'view my scores', 'evaluations i submitted'],
      destinationId: 'my-evaluations',
      steps: ['Open “My Evaluations” to review evaluations you have submitted.'],
      why: 'This page shows your recorded evaluation work.',
    },
  ],
  validator: [
    {
      id: 'verify-evidence',
      matches: ['verify evidence', 'verify a startup', 'evidence integrity', 'verify hash', 'submitted evidence'],
      destinationId: 'assigned-pilots',
      steps: [
        'Open a submitted milestone in “Assigned Pilots”.',
        'Select “Verify hash” for each linked evidence file and review the KPI readings.',
        'Complete the review checklist. Validate only when the evidence and readings are supported and every hash matches.',
        'If something needs correction, select “Request changes” and give a clear reason.',
      ],
      why: 'A hash match confirms the uploaded bytes have not changed; it does not prove that a field measurement is physically true.',
    },
    {
      id: 'review-milestone',
      matches: ['validate a milestone', 'review a milestone', 'request changes', 'reject a milestone'],
      destinationId: 'assigned-pilots',
      steps: [
        'Open the submitted milestone and inspect its evidence and KPI readings.',
        'Record KPI findings and complete the checklist.',
        'Choose “Validate”, “Request changes”, or “Reject”. Give a reason when requesting changes or rejecting.',
      ],
      why: 'Your recorded outcome controls whether the Officer can proceed with payment.',
    },
    {
      id: 'validator-audit',
      matches: ['audit log', 'verify audit', 'audit integrity'],
      destinationId: 'audit-log',
      steps: ['Open “Audit Log”, filter entries if needed, and select “Verify integrity”.'],
      why: 'Integrity verification checks the stored audit chain for changes.',
    },
  ],
};

const SUGGESTED_QUESTIONS = {
  officer: ['Where can I publish a challenge?', 'How do I select a startup?', 'How do I release a milestone payment?'],
  startup: ['How do I apply for a challenge?', 'Where can I submit milestone evidence?', 'When will I receive payment?'],
  evaluator: ['How do I score an eligible proposal?', 'Where can I see my evaluations?'],
  validator: ['How do I verify submitted evidence?', 'How do I review a milestone?', 'Where is the Audit Log?'],
};

export function createAssistantAppContext({ role, personaId, currentPageId, navigationDestinations = [] }) {
  const destinations = navigationDestinations.map(({ id, label }) => ({ id, label }));
  const currentPage = destinations.find((item) => item.id === currentPageId) || { id: currentPageId, label: 'your workspace' };
  return {
    role,
    roleLabel: ROLE_LABELS[role] || 'Demo user',
    personaId,
    currentPage,
    navigationDestinations: destinations,
    workflow: ROLE_WORKFLOWS[role] || '',
    allowedActions: (ROLE_GUIDANCE[role] || []).map((guide) => guide.id),
  };
}

export function getSuggestedQuestions(appContext) {
  return SUGGESTED_QUESTIONS[appContext?.role] || [];
}

export function createAssistantGreeting(appContext) {
  return {
    id: `assistant-welcome-${Date.now()}`,
    role: 'assistant',
    createdAt: new Date().toISOString(),
    text: `Hi, I’m StartupSetu Assistant. I can guide you through tasks for your ${appContext.roleLabel} role. Ask a question or choose one of the examples below.`,
  };
}

export function answerAssistantQuestion(question, appContext) {
  const normalized = String(question || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const guides = ROLE_GUIDANCE[appContext?.role] || [];
  const guide = guides.find((item) => item.matches.some((phrase) => normalized.includes(phrase))
    && appContext.allowedActions.includes(item.id));

  if (!guide) {
    const page = appContext.currentPage?.label || 'your workspace';
    const available = appContext.navigationDestinations.map((item) => item.label).join(', ');
    return {
      text: `I don’t have verified steps for that request as a ${appContext.roleLabel}. You’re currently on “${page}”. Available pages for your role: ${available || 'none listed'}. Try asking about one of those pages or actions.`,
      steps: [],
      why: '',
      destination: null,
      matchedAction: null,
    };
  }

  const destination = appContext.navigationDestinations.find((item) => item.id === guide.destinationId);
  if (!destination) {
    return {
      text: `I can’t confirm a destination for that task in your ${appContext.roleLabel} workspace.`,
      steps: [],
      why: '',
      destination: null,
      matchedAction: null,
    };
  }

  const currentLabel = appContext.currentPage?.label || 'your workspace';
  const firstStep = appContext.currentPage?.id === destination.id
    ? `You’re already on “${destination.label}”. Open the relevant item there.`
    : `From “${currentLabel}”, open “${destination.label}”.`;

  return {
    text: `Here’s how to ${guide.id.replaceAll('-', ' ')} as a ${appContext.roleLabel}:`,
    steps: [firstStep, ...guide.steps],
    why: guide.why,
    destination,
    matchedAction: guide.id,
  };
}
