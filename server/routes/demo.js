import express from 'express';
import crypto from 'node:crypto';
import { getConfig } from '../config.js';
import { getStore, mutate, nextId, resetStoreFiles } from '../store/store.js';
import { demoAuth, signDemoToken, PORTAL_ROLES } from '../middleware/demoAuth.js';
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

function getRoleScopedPilots(store, actor) {
  const pilots = store.pilots || [];
  if (actor.role === 'startup') return pilots.filter((pilot) => pilot.startupId === actor.personaId);
  if (actor.role === 'officer') return pilots.filter((pilot) => pilot.departmentId === actor.personaId);
  if (actor.role === 'validator') {
    return pilots.filter((pilot) => (pilot.milestones || []).some((milestone) => milestone.status === 'Submitted'));
  }
  return [];
}

function buildRecentActivity(store, actor) {
  const activity = [];
  const add = (id, at, title, detail, targetTab) => {
    const timestamp = new Date(at || '');
    if (!Number.isFinite(timestamp.getTime())) return;
    activity.push({ id, at: timestamp.toISOString(), title, detail, targetTab });
  };

  const challenges = (store.challenges || []).filter((challenge) => (
    actor.role === 'officer' && challenge.departmentId === actor.personaId
      ? challenge.status === 'Published'
      : false
  ));
  for (const challenge of challenges) {
    add(`challenge-${challenge.id}`, challenge.createdAt, 'Challenge published', challenge.title, 'applicants');
  }

  const challengeMap = new Map((store.challenges || []).map((challenge) => [challenge.id, challenge]));
  const startupMap = new Map((store.startups || []).map((startup) => [startup.id, startup]));
  const proposals = (store.proposals || []).filter((proposal) => {
    if (actor.role === 'startup') return proposal.startupId === actor.personaId;
    if (actor.role === 'officer') return challengeMap.get(proposal.challengeId)?.departmentId === actor.personaId;
    if (actor.role === 'evaluator') return proposal.eligibility?.eligible === true;
    return false;
  });

  for (const proposal of proposals) {
    const challengeTitle = challengeMap.get(proposal.challengeId)?.title || 'Challenge';
    const startupName = startupMap.get(proposal.startupId)?.name || 'Startup';
    if (actor.role === 'startup' || actor.role === 'officer') {
      add(`proposal-${proposal.id}-submitted`, proposal.submittedAt, actor.role === 'startup' ? 'Application submitted' : 'Application received', actor.role === 'startup' ? challengeTitle : `${startupName} · ${proposal.solutionTitle}`, actor.role === 'startup' ? 'my-applications' : 'applicants');
    }
    if (actor.role === 'officer' && proposal.selection) {
      add(`proposal-${proposal.id}-selected`, proposal.selection.at, 'Startup selected', proposal.solutionTitle, 'pilots');
    }
    if (actor.role === 'evaluator') {
      for (const evaluation of (proposal.evaluations || []).filter((item) => item.evaluatorId === actor.personaId)) {
        add(`evaluation-${proposal.id}-${evaluation.at}`, evaluation.at, 'Proposal evaluation submitted', proposal.solutionTitle, 'my-evaluations');
      }
    }
  }

  for (const pilot of getRoleScopedPilots(store, actor)) {
    for (const milestone of pilot.milestones || []) {
      const detail = `${pilot.title} · ${milestone.name}`;
      const targetTab = actor.role === 'startup' ? 'my-pilot' : actor.role === 'validator' ? 'assigned-pilots' : 'pilots';
      if (milestone.submission?.submittedAt) {
        add(`milestone-${milestone.id}-submitted`, milestone.submission.submittedAt, 'Milestone evidence submitted', detail, targetTab);
      }
      if (milestone.validation?.at && (actor.role !== 'validator' || milestone.validation.by === actor.personaId)) {
        add(`milestone-${milestone.id}-validated`, milestone.validation.at, 'Milestone review recorded', detail, targetTab);
      }
      if (milestone.payment?.at) {
        add(`milestone-${milestone.id}-payment`, milestone.payment.at, 'Milestone payment recorded', detail, targetTab);
      }
    }
    if (pilot.decision?.at) {
      add(`pilot-${pilot.id}-decision`, pilot.decision.at, 'Pilot decision recorded', `${pilot.title} · ${pilot.decision.outcome}`, actor.role === 'startup' ? 'my-pilot' : 'pilots');
    }
  }

  if (actor.role === 'officer') {
    for (const request of (store.adoptionRequests || []).filter((item) => item.fromDepartmentId === actor.personaId || item.toDepartmentId === actor.personaId)) {
      const at = request.acknowledgedAt || request.at;
      add(`adoption-${request.id}`, at, request.acknowledgedAt ? 'Adoption request acknowledged' : 'Adoption request received', request.note, 'scale-catalog');
    }
  }

  return activity.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
}

function buildDashboardWorkflow(store, actor) {
  if (actor.role === 'officer' || actor.role === 'startup') {
    const pilots = getRoleScopedPilots(store, actor);
    const pilot = pilots.find((item) => item.status === 'Active');
    if (pilot) {
      const milestones = (pilot.milestones || []).map((milestone) => ({
        id: milestone.id,
        title: milestone.name,
        status: milestone.status,
        detail: milestone.dueWeek ? `Target week ${milestone.dueWeek}` : '',
      }));
      const completed = milestones.filter((item) => ['Validated', 'PaymentReleased'].includes(item.status)).length;
      return {
        title: 'Pilot progress',
        subtitle: pilot.title,
        completed,
        total: milestones.length,
        percent: milestones.length ? Math.round((completed / milestones.length) * 100) : 0,
        items: milestones,
        targetTab: actor.role === 'startup' ? 'my-pilot' : 'pilots',
      };
    }
  }

  if (actor.role === 'evaluator') {
    const startupNames = new Map((store.startups || []).map((startup) => [startup.id, startup.name]));
    const items = (store.proposals || []).filter((proposal) => proposal.eligibility?.eligible === true
      && !(proposal.evaluations || []).some((evaluation) => evaluation.evaluatorId === actor.personaId))
      .slice(0, 5)
      .map((proposal) => ({ id: proposal.id, title: proposal.solutionTitle, status: proposal.status, detail: startupNames.get(proposal.startupId) || 'Startup' }));
    return { title: 'Evaluation queue', subtitle: 'Eligible proposals ready for review', completed: 0, total: items.length, percent: 0, items, targetTab: 'evaluation-queue' };
  }

  if (actor.role === 'validator') {
    const items = getRoleScopedPilots(store, actor).flatMap((pilot) => (pilot.milestones || [])
      .filter((milestone) => milestone.status === 'Submitted')
      .map((milestone) => ({ id: milestone.id, title: milestone.name, status: milestone.status, detail: pilot.title })))
      .slice(0, 5);
    return { title: 'Milestones needing review', subtitle: 'Submitted evidence and KPI readings', completed: 0, total: items.length, percent: 0, items, targetTab: 'assigned-pilots' };
  }

  return {
    title: 'Pilot progress',
    subtitle: 'No active pilots yet',
    completed: 0,
    total: 0,
    percent: 0,
    items: [],
    targetTab: actor.role === 'startup' ? 'my-pilot' : 'pilots',
  };
}

function createDashboardSummary(store, actor, cards) {
  return {
    cards,
    recentActivity: buildRecentActivity(store, actor),
    workflow: buildDashboardWorkflow(store, actor),
  };
}

function computeDashboardSummary(store, actor) {
  if (actor.role === 'admin') {
    return { cards: [], recentActivity: [], workflow: { title: 'Administration', subtitle: 'Platform settings and simulated accounts', items: [], targetTab: 'admin-dashboard' } };
  }
  if (actor.role === 'officer') {
    const challenges = (store.challenges || []).filter((challenge) => challenge.departmentId === actor.personaId);
    const challengeIds = new Set(challenges.map((challenge) => challenge.id));
    const proposals = (store.proposals || []).filter((proposal) => challengeIds.has(proposal.challengeId));
    const pilots = (store.pilots || []).filter((pilot) => pilot.departmentId === actor.personaId);
    return createDashboardSummary(store, actor, [
        { label: 'Department challenges', value: challenges.length },
        { label: 'Applicants', value: proposals.length },
        { label: 'Pilots', value: pilots.length },
        { label: 'Payments awaiting release', value: pilots.filter((pilot) => ['Active', 'Completed', 'Decided'].includes(pilot.status)).reduce((count, pilot) => count + (pilot.milestones || []).filter((milestone) => milestone.status === 'Validated' && !milestone.payment).length, 0) },
        { label: 'Adoption requests to acknowledge', value: (store.adoptionRequests || []).filter((item) => item.toDepartmentId === actor.personaId && item.status === 'Requested').length },
      ]);
  }
  if (actor.role === 'startup') {
    const proposals = (store.proposals || []).filter((proposal) => proposal.startupId === actor.personaId);
    const pilots = (store.pilots || []).filter((pilot) => pilot.startupId === actor.personaId);
    return createDashboardSummary(store, actor, [
        { label: 'Applications', value: proposals.length },
        { label: 'Pilots', value: pilots.length },
        { label: 'Milestones needing work', value: pilots.filter((pilot) => pilot.status === 'Active').reduce((count, pilot) => count + (pilot.milestones || []).filter((milestone) => ['Pending', 'ChangesRequested'].includes(milestone.status)).length, 0) },
        { label: 'Payments received', value: pilots.reduce((count, pilot) => count + (pilot.milestones || []).filter((milestone) => Boolean(milestone.payment)).length, 0) },
      ]);
  }
  if (actor.role === 'evaluator') {
    const proposals = (store.proposals || []).filter((proposal) => proposal.eligibility?.eligible === true);
    return createDashboardSummary(store, actor, [
        { label: 'Proposals awaiting your evaluation', value: proposals.filter((proposal) => !(proposal.evaluations || []).some((item) => item.evaluatorId === actor.personaId)).length },
        { label: 'Evaluations submitted', value: proposals.reduce((count, proposal) => count + (proposal.evaluations || []).filter((item) => item.evaluatorId === actor.personaId).length, 0) },
      ]);
  }
  const milestones = getRoleScopedPilots(store, actor).flatMap((pilot) => pilot.milestones || []);
  return createDashboardSummary(store, actor, [
      { label: 'Submitted milestones awaiting review', value: milestones.filter((milestone) => milestone.status === 'Submitted').length },
      { label: 'Validated milestones', value: milestones.filter((milestone) => ['Validated', 'PaymentReleased'].includes(milestone.status)).length },
    ]);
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
      if (!PORTAL_ROLES.includes(role)) {
        throw new AppError(400, 'INVALID_ROLE', 'Role must be officer, startup, evaluator, or validator');
      }

      const store = await getStore();
      const accountState = store.adminUserState?.[`${role}:${personaId}`];
      if (accountState?.active === false) {
        throw new AppError(403, 'ACCOUNT_INACTIVE', 'This simulated demo account is inactive. Ask an administrator to reactivate it.');
      }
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

  router.post('/admin-session', async (req, res, next) => {
    try {
      const { demoMode, adminDemoCode } = getConfig();
      const providedCode = String(req.body?.code || '');
      if (!demoMode || !adminDemoCode) {
        throw new AppError(503, 'ADMIN_DEMO_UNAVAILABLE', 'Admin demo access is not configured. Set ADMIN_DEMO_CODE and enable DEMO_MODE.');
      }
      const provided = Buffer.from(providedCode);
      const expected = Buffer.from(adminDemoCode);
      const matches = provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
      if (!matches) throw new AppError(401, 'INVALID_ADMIN_CODE', 'The Admin demo access code is incorrect.');

      const actor = { role: 'admin', personaId: 'admin-demo', label: 'StartupSetu Administrator (Simulated)' };
      res.json({ token: signDemoToken(actor), actor });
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
