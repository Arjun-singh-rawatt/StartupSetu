import express from 'express';
import { getStore, mutate, nextId } from '../store/store.js';
import { requireRole } from '../middleware/requireRole.js';
import { AppError } from '../middleware/errors.js';
import { transitionChallenge } from '../domain/stateMachine.js';
import { generateChallengeDraft } from '../ai/geminiClient.js';

export function createChallengesRouter() {
  const router = express.Router();

  router.get('/', requireRole('officer', 'startup', 'evaluator'), async (req, res, next) => {
    try {
      const store = await getStore();
      const { role, personaId } = req.actor;
      let list = store.challenges || [];
      if (role === 'officer') {
        list = list.filter((c) => c.departmentId === personaId || c.status === 'Published');
      } else {
        list = list.filter((c) => c.status === 'Published');
      }
      res.json({ challenges: list });
    } catch (err) {
      next(err);
    }
  });

  router.post('/ai-draft', requireRole('officer'), async (req, res, next) => {
    try {
      const { promptText, sector } = req.body || {};
      if (!promptText || !String(promptText).trim()) {
        throw new AppError(400, 'VALIDATION_ERROR', 'promptText is required');
      }
      const { draft, mode } = await generateChallengeDraft({
        promptText: String(promptText).trim(),
        sector: sector ? String(sector).trim() : '',
      });
      res.json({ draft, mode });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requireRole('officer'), async (req, res, next) => {
    try {
      const body = req.body || {};
      if (!body.title || !body.problem) {
        throw new AppError(400, 'VALIDATION_ERROR', 'title and problem are required');
      }
      const id = nextId('ch');
      const status = body.publish ? 'Published' : 'Draft';
      const challenge = {
        id,
        departmentId: req.actor.personaId,
        title: String(body.title).trim(),
        problem: String(body.problem).trim(),
        sector: String(body.sector || 'GovTech').trim(),
        budgetMax: Number(body.budgetMax) || 2500000,
        durationWeeks: Number(body.durationWeeks) || 12,
        kpis: Array.isArray(body.kpis) ? body.kpis : [],
        eligibility: {
          requiredCertifications: Array.isArray(body.eligibility?.requiredCertifications)
            ? body.eligibility.requiredCertifications
            : [],
          minYearsOperation: Number(body.eligibility?.minYearsOperation ?? 2),
          minTurnover: Number(body.eligibility?.minTurnover ?? 50),
          mandatory: Array.isArray(body.eligibility?.mandatory) ? body.eligibility.mandatory : [],
          exemptionsAllowed: {
            dpiitWaivesExperience: Boolean(body.eligibility?.exemptionsAllowed?.dpiitWaivesExperience ?? true),
            dpiitWaivesTurnover: Boolean(body.eligibility?.exemptionsAllowed?.dpiitWaivesTurnover ?? true),
          },
        },
        milestoneTemplate: Array.isArray(body.milestoneTemplate) && body.milestoneTemplate.length
          ? body.milestoneTemplate
          : [
              { name: 'Phase 1 Deployment', amount: Math.round((Number(body.budgetMax) || 2500000) / 2), dueWeek: 6 },
              { name: 'Final SLA Handover', amount: Math.round((Number(body.budgetMax) || 2500000) / 2), dueWeek: Number(body.durationWeeks) || 12 },
            ],
        status,
        createdBy: req.actor.personaId,
        createdAt: new Date().toISOString(),
      };

      await mutate(
        (draft) => {
          draft.challenges.push(challenge);
          return challenge;
        },
        {
          actorRole: req.actor.role,
          actorId: req.actor.personaId,
          action: status === 'Published' ? 'CHALLENGE_PUBLISHED' : 'CHALLENGE_CREATED',
          entityType: 'challenge',
          entityId: id,
          details: { title: challenge.title, status },
        }
      );

      res.status(201).json({ challenge });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/publish', requireRole('officer'), async (req, res, next) => {
    try {
      const { id } = req.params;
      const { result } = await mutate(
        (draft) => {
          const ch = (draft.challenges || []).find((c) => c.id === id);
          if (!ch) throw new AppError(404, 'NOT_FOUND', 'Challenge not found');
          if (ch.departmentId !== req.actor.personaId) {
            throw new AppError(403, 'FORBIDDEN', 'Cannot publish challenge owned by another department');
          }
          transitionChallenge(ch, 'Published');
          return ch;
        },
        {
          actorRole: req.actor.role,
          actorId: req.actor.personaId,
          action: 'CHALLENGE_PUBLISHED',
          entityType: 'challenge',
          entityId: id,
        }
      );
      res.json({ challenge: result });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
