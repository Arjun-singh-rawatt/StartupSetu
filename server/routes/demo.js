import express from 'express';
import { getConfig } from '../config.js';
import { getStore, mutate, nextId, resetStoreFiles } from '../store/store.js';
import { demoAuth, signDemoToken, VALID_ROLES } from '../middleware/demoAuth.js';
import { AppError } from '../middleware/errors.js';

function computeNextAction(store, actor) {
  if (actor.role === 'officer') {
    const ownPilots = (store.pilots || []).filter((p) => p.departmentId === actor.personaId);
    const readyForPay = ownPilots.find((pilot) => pilot.status === 'Active'
      && (pilot.milestones || []).some((milestone) => milestone.status === 'Validated'));
    if (readyForPay) {
      return {
        title: 'Release validated milestone payment',
        detail: `Pilot "${readyForPay.title}" has a validated milestone awaiting payment release.`,
        targetTab: 'pilots',
      };
    }
    const readyToComplete = ownPilots.find((pilot) => pilot.status === 'Active'
      && (pilot.milestones || []).length > 0
      && pilot.milestones.every((milestone) => ['Validated', 'PaymentReleased'].includes(milestone.status)));
    if (readyToComplete) {
      return { title: 'Complete a validated pilot', detail: `All milestones for "${readyToComplete.title}" are validated.`, targetTab: 'pilots' };
    }
    const decisionPending = ownPilots.find((pilot) => {
      if (!['Completed', 'Terminated'].includes(pilot.status)) return false;
      if (!pilot.decision) return true;
      if (pilot.decision.outcome !== 'Extend') return false;
      if (pilot.status === 'Terminated') return true;
      return Boolean(pilot.completedAt && new Date(pilot.completedAt) > new Date(pilot.decision.at));
    });
    if (decisionPending) {
      return { title: 'Record a pilot decision', detail: `"${decisionPending.title}" is ready for a Scale, Extend, or Do not scale decision.`, targetTab: 'pilots' };
    }
    const adoptionRequest = (store.adoptionRequests || []).find((item) => item.toDepartmentId === actor.personaId && item.status === 'Requested');
    if (adoptionRequest) {
      return { title: 'Acknowledge a scale adoption request', detail: 'Another department is waiting for the owning department to respond.', targetTab: 'scale-catalog' };
    }
    const openChallenges = (store.challenges || []).filter(
      (c) => c.departmentId === actor.personaId && c.status === 'Published'
    );
    if (openChallenges.length > 0) {
      return {
        title: 'Review incoming applicants',
        detail: `${openChallenges.length} published challenge(s) active for your department.`,
        targetTab: 'applicants',
      };
    }
    const scaledSolutions = (store.catalogEntries || []).length;
    if (scaledSolutions > 0) {
      return { title: 'Review the Scale Catalog', detail: `${scaledSolutions} validated solution(s) are available for reuse.`, targetTab: 'scale-catalog' };
    }
    return {
      title: 'Publish a new challenge',
      detail: 'Create and publish a GovTech problem statement for startups.',
      targetTab: 'create-challenge',
    };
  }

  if (actor.role === 'startup') {
    const ownPilots = (store.pilots || []).filter((pilot) => pilot.startupId === actor.personaId);
    const changesRequested = ownPilots.find((pilot) => pilot.status === 'Active'
      && (pilot.milestones || []).some((milestone) => milestone.status === 'ChangesRequested'));
    if (changesRequested) {
      return { title: 'Revise a milestone submission', detail: `A validator requested changes to "${changesRequested.title}".`, targetTab: 'my-pilot' };
    }
    const activePilot = ownPilots.find((pilot) => pilot.status === 'Active');
    if (activePilot) {
      return {
        title: 'Submit pilot milestone & KPIs',
        detail: `Active pilot "${activePilot.title}" is in progress.`,
        targetTab: 'my-pilot',
      };
    }
    const ownProposals = (store.proposals || []).filter((proposal) => proposal.startupId === actor.personaId);
    const waitingProposal = ownProposals.find((proposal) => ['Eligible', 'UnderEvaluation', 'Evaluated', 'Shortlisted'].includes(proposal.status));
    if (waitingProposal) {
      return { title: 'Check your application status', detail: `"${waitingProposal.solutionTitle}" is awaiting the next procurement step.`, targetTab: 'my-applications' };
    }
    const completedPilot = ownPilots.find((pilot) => ['Completed', 'Decided', 'Terminated'].includes(pilot.status));
    if (completedPilot) {
      return { title: 'Review your pilot outcome', detail: `Open the recorded outcome for "${completedPilot.title}".`, targetTab: 'my-pilot' };
    }
    return {
      title: 'Discover open government challenges',
      detail: `${(store.challenges || []).filter((c) => c.status === 'Published').length} published challenge(s) open for proposals.`,
      targetTab: 'discover',
    };
  }

  if (actor.role === 'evaluator') {
    const queueCount = (store.proposals || []).filter((proposal) => proposal.eligibility?.eligible === true
      && !(proposal.evaluations || []).some((evaluation) => evaluation.evaluatorId === actor.personaId)).length;
    const myEvaluations = (store.proposals || []).reduce((count, proposal) => count
      + (proposal.evaluations || []).filter((evaluation) => evaluation.evaluatorId === actor.personaId).length, 0);
    return {
      title: queueCount > 0 ? 'Score eligible proposals' : 'Evaluation queue is clear',
      detail: queueCount > 0 ? `${queueCount} eligible proposal(s) still need your rubric evaluation.` : `${myEvaluations} evaluation(s) submitted by you.`,
      targetTab: queueCount > 0 ? 'evaluation-queue' : 'my-evaluations',
    };
  }

  if (actor.role === 'validator') {
    const pendingMilestones = (store.pilots || []).reduce(
      (acc, p) => acc + (p.milestones || []).filter((m) => m.status === 'Submitted').length,
      0
    );
    return {
      title: pendingMilestones > 0 ? 'Verify submitted pilot evidence' : 'No milestones awaiting review',
      detail: `${pendingMilestones} submitted milestone(s) require SHA-256 & KPI verification.`,
      targetTab: 'assigned-pilots',
    };
  }

  return { title: 'Welcome', detail: 'Select an action from the sidebar.', targetTab: 'dashboard' };
}

function computeDashboardSummary(store, actor) {
  if (actor.role === 'officer') {
    const challenges = (store.challenges || []).filter((challenge) => challenge.departmentId === actor.personaId);
    const challengeIds = new Set(challenges.map((challenge) => challenge.id));
    const proposals = (store.proposals || []).filter((proposal) => challengeIds.has(proposal.challengeId));
    const pilots = (store.pilots || []).filter((pilot) => pilot.departmentId === actor.personaId);
    return {
      cards: [
        { label: 'Department challenges', value: challenges.length },
        { label: 'Applicants', value: proposals.length },
        { label: 'Pilots', value: pilots.length },
        { label: 'Payments awaiting release', value: pilots.filter((pilot) => ['Active', 'Completed', 'Decided'].includes(pilot.status)).reduce((count, pilot) => count + (pilot.milestones || []).filter((milestone) => milestone.status === 'Validated' && !milestone.payment).length, 0) },
        { label: 'Adoption requests to acknowledge', value: (store.adoptionRequests || []).filter((item) => item.toDepartmentId === actor.personaId && item.status === 'Requested').length },
      ],
    };
  }
  if (actor.role === 'startup') {
    const proposals = (store.proposals || []).filter((proposal) => proposal.startupId === actor.personaId);
    const pilots = (store.pilots || []).filter((pilot) => pilot.startupId === actor.personaId);
    return {
      cards: [
        { label: 'Applications', value: proposals.length },
        { label: 'Pilots', value: pilots.length },
        { label: 'Milestones needing work', value: pilots.filter((pilot) => pilot.status === 'Active').reduce((count, pilot) => count + (pilot.milestones || []).filter((milestone) => ['Pending', 'ChangesRequested'].includes(milestone.status)).length, 0) },
        { label: 'Payments received', value: pilots.reduce((count, pilot) => count + (pilot.milestones || []).filter((milestone) => Boolean(milestone.payment)).length, 0) },
      ],
    };
  }
  if (actor.role === 'evaluator') {
    const proposals = (store.proposals || []).filter((proposal) => proposal.eligibility?.eligible === true);
    return {
      cards: [
        { label: 'Proposals awaiting your evaluation', value: proposals.filter((proposal) => !(proposal.evaluations || []).some((item) => item.evaluatorId === actor.personaId)).length },
        { label: 'Evaluations submitted', value: proposals.reduce((count, proposal) => count + (proposal.evaluations || []).filter((item) => item.evaluatorId === actor.personaId).length, 0) },
      ],
    };
  }
  const milestones = (store.pilots || []).flatMap((pilot) => pilot.milestones || []);
  return {
    cards: [
      { label: 'Submitted milestones awaiting review', value: milestones.filter((milestone) => milestone.status === 'Submitted').length },
      { label: 'Validated milestones', value: milestones.filter((milestone) => ['Validated', 'PaymentReleased'].includes(milestone.status)).length },
    ],
  };
}

export function createDemoRouter() {
  const router = express.Router();

  router.get('/personas', async (_req, res, next) => {
    try {
      const cfg = getConfig();
      const store = await getStore(cfg);
      res.json({
        demoMode: cfg.demoMode,
        departments: store.departments || [],
        startups: (store.startups || []).map((s) => ({
          id: s.id,
          name: s.name,
          dpiitRecognised: s.dpiitRecognised,
          incorporationYear: s.incorporationYear,
          annualTurnover: s.annualTurnover,
          certifications: s.certifications,
          sectors: s.sectors,
        })),
        evaluators: [{ id: 'eval-1', name: 'Dr. Vikram Menon (Technical Panel)' }],
        validators: [{ id: 'val-1', name: 'Meera Iyer (Independent IV&V Auditor)' }],
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/session', async (req, res, next) => {
    try {
      const { role, personaId, newStartup } = req.body || {};
      if (!VALID_ROLES.includes(role)) {
        throw new AppError(400, 'INVALID_ROLE', 'Role must be officer, startup, evaluator, or validator');
      }

      const store = await getStore();
      let resolvedId = personaId;
      let label = '';

      if (role === 'officer') {
        const dept = (store.departments || []).find((d) => d.id === personaId);
        if (!dept) throw new AppError(400, 'INVALID_PERSONA', 'Unknown department persona');
        label = `${dept.officerName} (${dept.shortName})`;
      } else if (role === 'startup') {
        if (newStartup && typeof newStartup === 'object') {
          if (!newStartup.name || !String(newStartup.name).trim()) {
            throw new AppError(400, 'VALIDATION_ERROR', 'Startup name is required');
          }
          const id = nextId('st');
          const created = {
            id,
            name: String(newStartup.name).trim(),
            dpiitRecognised: Boolean(newStartup.dpiitRecognised),
            incorporationYear: Number(newStartup.incorporationYear) || new Date().getFullYear(),
            annualTurnover: Number(newStartup.annualTurnover) || 0,
            certifications: Array.isArray(newStartup.certifications) ? newStartup.certifications : [],
            sectors: Array.isArray(newStartup.sectors) && newStartup.sectors.length ? newStartup.sectors : ['GovTech'],
            teamSize: Number(newStartup.teamSize) || 5,
            priorGovWork: Number(newStartup.priorGovWork) || 0,
            profileText: String(newStartup.profileText || 'Newly registered GovTech startup.'),
            website: String(newStartup.website || ''),
          };
          await mutate(
            (draft) => {
              draft.startups.push(created);
              return created;
            },
            {
              actorRole: 'startup',
              actorId: id,
              action: 'STARTUP_REGISTERED',
              entityType: 'startup',
              entityId: id,
              details: { name: created.name, dpiitRecognised: created.dpiitRecognised },
            }
          );
          resolvedId = id;
          label = created.name;
        } else {
          const st = (store.startups || []).find((s) => s.id === personaId);
          if (!st) throw new AppError(400, 'INVALID_PERSONA', 'Unknown startup persona');
          label = st.name;
        }
      } else if (role === 'evaluator') {
        resolvedId = 'eval-1';
        label = 'Dr. Vikram Menon (Evaluator)';
      } else if (role === 'validator') {
        resolvedId = 'val-1';
        label = 'Meera Iyer (Validator)';
      }

      const token = signDemoToken({ role, personaId: resolvedId });
      res.json({
        token,
        actor: { role, personaId: resolvedId, label },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', demoAuth, async (req, res, next) => {
    try {
      const store = await getStore();
      const nextAction = computeNextAction(store, req.actor);
      res.json({
        actor: req.actor,
        nextAction,
        summary: computeDashboardSummary(store, req.actor),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/reset', async (_req, res, next) => {
    try {
      const cfg = getConfig();
      if (!cfg.demoMode) {
        throw new AppError(403, 'DEMO_MODE_DISABLED', 'Demo reset is only allowed when DEMO_MODE=true');
      }
      await resetStoreFiles(cfg);
      res.json({ ok: true, message: 'Demo data reset to initial seed' });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
