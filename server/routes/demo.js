import express from 'express';
import { getConfig } from '../config.js';
import { getStore, mutate, nextId, resetStoreFiles } from '../store/store.js';
import { demoAuth, signDemoToken, VALID_ROLES } from '../middleware/demoAuth.js';
import { AppError } from '../middleware/errors.js';

function computeNextAction(store, actor) {
  if (actor.role === 'officer') {
    const ownPilots = (store.pilots || []).filter((p) => p.departmentId === actor.personaId);
    const readyForPay = ownPilots.find((p) =>
      (p.milestones || []).some((m) => m.status === 'Validated')
    );
    if (readyForPay) {
      return {
        title: 'Release validated milestone payment',
        detail: `Pilot "${readyForPay.title}" has a validated milestone awaiting payment release.`,
        targetTab: 'pilots',
      };
    }
    const openChallenges = (store.challenges || []).filter(
      (c) => c.departmentId === actor.personaId && c.status === 'Published'
    );
    return {
      title: openChallenges.length > 0 ? 'Review incoming applicants' : 'Publish a new challenge',
      detail:
        openChallenges.length > 0
          ? `${openChallenges.length} published challenge(s) active for your department.`
          : 'Create and publish a GovTech problem statement for startups.',
      targetTab: openChallenges.length > 0 ? 'applicants' : 'create-challenge',
    };
  }

  if (actor.role === 'startup') {
    const activePilot = (store.pilots || []).find(
      (p) => p.startupId === actor.personaId && p.status === 'Active'
    );
    if (activePilot) {
      return {
        title: 'Submit pilot milestone & KPIs',
        detail: `Active pilot "${activePilot.title}" is in progress.`,
        targetTab: 'my-pilot',
      };
    }
    return {
      title: 'Discover open government challenges',
      detail: `${(store.challenges || []).filter((c) => c.status === 'Published').length} published challenge(s) open for proposals.`,
      targetTab: 'discover',
    };
  }

  if (actor.role === 'evaluator') {
    const queueCount = (store.proposals || []).filter((p) =>
      ['Eligible', 'UnderEvaluation'].includes(p.status)
    ).length;
    return {
      title: queueCount > 0 ? 'Score eligible proposals' : 'Evaluation queue is clear',
      detail: `${queueCount} eligible proposal(s) awaiting rubric evaluation.`,
      targetTab: 'evaluation-queue',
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
        summary: {
          challenges: (store.challenges || []).length,
          proposals: (store.proposals || []).length,
          pilots: (store.pilots || []).length,
          catalogEntries: (store.catalogEntries || []).length,
          auditEntries: (store.auditLog || []).length,
        },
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
