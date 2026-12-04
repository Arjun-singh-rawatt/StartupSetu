import express from 'express';
import { getConfig } from '../config.js';
import { getStore, mutate, nextId } from '../store/store.js';
import { requireRole } from '../middleware/requireRole.js';
import { AppError } from '../middleware/errors.js';
import { createUploadMiddleware, computeFileSha256 } from '../middleware/upload.js';
import { evaluateEligibility } from '../domain/eligibility.js';
import { rankEligibleProposals } from '../domain/matching.js';
import { transitionChallenge, transitionProposal } from '../domain/stateMachine.js';
import { scoreProposalSuitability } from '../ai/geminiClient.js';

export function createProposalsRouter() {
  const router = express.Router();
  const uploadDocs = createUploadMiddleware('documents', 5);

  router.get('/', requireRole('officer', 'startup', 'evaluator'), async (req, res, next) => {
    try {
      const store = await getStore();
      const { role, personaId } = req.actor;
      const { challengeId } = req.query;
      const challengeMap = new Map((store.challenges || []).map((c) => [c.id, c]));
      const startupMap = new Map((store.startups || []).map((s) => [s.id, s]));

      let list = store.proposals || [];
      if (challengeId) {
        list = list.filter((p) => p.challengeId === challengeId);
      }

      if (role === 'startup') {
        list = list.filter((p) => p.startupId === personaId);
      } else if (role === 'officer') {
        list = list.filter((p) => challengeMap.get(p.challengeId)?.departmentId === personaId);
      } else if (role === 'evaluator') {
        list = list.filter((p) => p.eligibility?.eligible === true);
      }

      const enriched = list.map((p) => ({
        ...p,
        challengeTitle: challengeMap.get(p.challengeId)?.title || p.challengeId,
        startupName: startupMap.get(p.startupId)?.name || p.startupId,
        startupDpiit: Boolean(startupMap.get(p.startupId)?.dpiitRecognised),
      }));

      res.json({ proposals: enriched });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', requireRole('startup'), uploadDocs, async (req, res, next) => {
    try {
      const body = req.body || {};
      const { challengeId, solutionTitle, proposedSolution, budgetAsk, timelineWeeks } = body;
      if (!challengeId || !solutionTitle || !proposedSolution) {
        throw new AppError(400, 'VALIDATION_ERROR', 'challengeId, solutionTitle, and proposedSolution are required');
      }

      const store = await getStore();
      const challenge = (store.challenges || []).find((c) => c.id === challengeId);
      if (!challenge) throw new AppError(404, 'NOT_FOUND', 'Challenge not found');
      if (challenge.status !== 'Published') {
        throw new AppError(409, 'CHALLENGE_NOT_OPEN', 'Challenge is not open for applications');
      }

      const duplicate = (store.proposals || []).find(
        (p) => p.challengeId === challengeId && p.startupId === req.actor.personaId
      );
      if (duplicate) {
        throw new AppError(409, 'DUPLICATE_APPLICATION', 'Startup has already applied to this challenge');
      }

      const startup = (store.startups || []).find((s) => s.id === req.actor.personaId);
      if (!startup) throw new AppError(404, 'NOT_FOUND', 'Startup profile not found');

      const proposalId = nextId('pr');
      const uploadedFiles = req.files || [];
      const evidenceRecords = [];
      for (const file of uploadedFiles) {
        const sha256 = await computeFileSha256(file.path);
        evidenceRecords.push({
          id: nextId('evd'),
          pilotId: null,
          milestoneId: null,
          proposalId,
          originalName: file.originalname,
          storedName: file.filename,
          mime: file.mimetype,
          size: file.size,
          sha256,
          uploadedBy: req.actor.personaId,
          uploadedAt: new Date().toISOString(),
        });
      }

      const draftProposal = {
        id: proposalId,
        challengeId,
        startupId: req.actor.personaId,
        solutionTitle: String(solutionTitle).trim(),
        proposedSolution: String(proposedSolution).trim(),
        budgetAsk: Number(budgetAsk) || 0,
        timelineWeeks: Number(timelineWeeks) || 0,
        documents: evidenceRecords.map((e) => e.id),
        status: 'Submitted',
        eligibility: null,
        aiMatch: null,
        evaluations: [],
        shortlisted: false,
        selection: null,
        submittedAt: new Date().toISOString(),
      };

      const eligibility = evaluateEligibility(challenge, startup, draftProposal);
      draftProposal.eligibility = eligibility;
      draftProposal.status = eligibility.eligible ? 'Eligible' : 'Ineligible';

      if (eligibility.eligible) {
        draftProposal.aiMatch = await scoreProposalSuitability({
          challenge,
          startup,
          proposal: draftProposal,
        });
      }

      await mutate(
        (draft) => {
          draft.evidences.push(...evidenceRecords);
          draft.proposals.push(draftProposal);
          return draftProposal;
        },
        {
          actorRole: req.actor.role,
          actorId: req.actor.personaId,
          action: 'PROPOSAL_SUBMITTED',
          entityType: 'proposal',
          entityId: proposalId,
          details: { challengeId, eligible: eligibility.eligible, status: draftProposal.status },
        }
      );

      res.status(201).json({ proposal: draftProposal });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/recompute', requireRole('officer'), async (req, res, next) => {
    try {
      const { id } = req.params;
      const store = await getStore();
      const existing = (store.proposals || []).find((p) => p.id === id);
      if (!existing) throw new AppError(404, 'NOT_FOUND', 'Proposal not found');
      const challenge = (store.challenges || []).find((c) => c.id === existing.challengeId);
      if (!challenge || challenge.departmentId !== req.actor.personaId) {
        throw new AppError(403, 'FORBIDDEN', 'Cannot recompute proposal for another department');
      }
      const startup = (store.startups || []).find((s) => s.id === existing.startupId);
      const eligibility = evaluateEligibility(challenge, startup, existing);
      const aiMatch = eligibility.eligible
        ? await scoreProposalSuitability({ challenge, startup, proposal: existing })
        : null;

      const { result } = await mutate(
        (draft) => {
          const prop = draft.proposals.find((p) => p.id === id);
          prop.eligibility = eligibility;
          prop.aiMatch = aiMatch;
          if (['Submitted', 'Eligible', 'Ineligible'].includes(prop.status)) {
            prop.status = eligibility.eligible ? 'Eligible' : 'Ineligible';
          }
          return prop;
        },
        {
          actorRole: req.actor.role,
          actorId: req.actor.personaId,
          action: 'PROPOSAL_RECOMPUTED',
          entityType: 'proposal',
          entityId: id,
          details: { eligible: eligibility.eligible },
        }
      );
      res.json({ proposal: result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/evaluate', requireRole('evaluator'), async (req, res, next) => {
    try {
      const { id } = req.params;
      const { rubricScores, comments, conflictDeclared } = req.body || {};
      if (conflictDeclared !== true) {
        throw new AppError(400, 'COI_REQUIRED', 'No-conflict-of-interest declaration is required');
      }
      if (!comments || !String(comments).trim()) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Evaluation comments are required');
      }

      const max = getConfig().rubricMax;
      const scores = {
        technical: Number(rubricScores?.technical ?? 0),
        innovation: Number(rubricScores?.innovation ?? 0),
        feasibility: Number(rubricScores?.feasibility ?? 0),
        costEffectiveness: Number(rubricScores?.costEffectiveness ?? 0),
        impact: Number(rubricScores?.impact ?? 0),
      };

      for (const [k, limit] of Object.entries(max)) {
        if (!Number.isFinite(scores[k]) || scores[k] < 0 || scores[k] > limit) {
          throw new AppError(400, 'VALIDATION_ERROR', `Score '${k}' must be between 0 and ${limit}`);
        }
      }
      const total = Object.values(scores).reduce((a, b) => a + b, 0);

      const { result } = await mutate(
        (draft) => {
          const prop = (draft.proposals || []).find((p) => p.id === id);
          if (!prop) throw new AppError(404, 'NOT_FOUND', 'Proposal not found');
          if (!prop.eligibility?.eligible) {
            throw new AppError(409, 'INELIGIBLE_PROPOSAL', 'Ineligible proposals cannot be evaluated');
          }
          prop.evaluations = prop.evaluations || [];
          prop.evaluations.push({
            evaluatorId: req.actor.personaId,
            rubricScores: scores,
            total,
            comments: String(comments).trim(),
            conflictDeclared: true,
            at: new Date().toISOString(),
          });
          if (['Eligible', 'UnderEvaluation'].includes(prop.status)) {
            transitionProposal(prop, 'Evaluated');
          }
          return prop;
        },
        {
          actorRole: req.actor.role,
          actorId: req.actor.personaId,
          action: 'PROPOSAL_EVALUATED',
          entityType: 'proposal',
          entityId: id,
          details: { total },
        }
      );

      res.json({ proposal: result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/shortlist', requireRole('officer'), async (req, res, next) => {
    try {
      const { id } = req.params;
      const { result } = await mutate(
        (draft) => {
          const prop = (draft.proposals || []).find((p) => p.id === id);
          if (!prop) throw new AppError(404, 'NOT_FOUND', 'Proposal not found');
          const ch = (draft.challenges || []).find((c) => c.id === prop.challengeId);
          if (!ch || ch.departmentId !== req.actor.personaId) {
            throw new AppError(403, 'FORBIDDEN', 'Cannot shortlist proposal for another department');
          }
          if (!prop.eligibility?.eligible) {
            throw new AppError(409, 'INELIGIBLE_PROPOSAL', 'Ineligible proposal cannot be shortlisted');
          }
          if ((prop.evaluations || []).length === 0) {
            throw new AppError(409, 'NOT_EVALUATED', 'Proposal must be evaluated before shortlisting');
          }
          prop.shortlisted = true;
          if (prop.status === 'Evaluated') {
            transitionProposal(prop, 'Shortlisted');
          }
          return prop;
        },
        {
          actorRole: req.actor.role,
          actorId: req.actor.personaId,
          action: 'PROPOSAL_SHORTLISTED',
          entityType: 'proposal',
          entityId: id,
        }
      );
      res.json({ proposal: result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/select', requireRole('officer'), async (req, res, next) => {
    try {
      const { id } = req.params;
      const { justification } = req.body || {};

      let auditDetails = {};
      const { result } = await mutate(
        (draft) => {
          const prop = (draft.proposals || []).find((p) => p.id === id);
          if (!prop) throw new AppError(404, 'NOT_FOUND', 'Proposal not found');
          const ch = (draft.challenges || []).find((c) => c.id === prop.challengeId);
          if (!ch || ch.departmentId !== req.actor.personaId) {
            throw new AppError(403, 'FORBIDDEN', 'Cannot select proposal for another department');
          }
          if (!prop.eligibility?.eligible) {
            throw new AppError(409, 'INELIGIBLE_PROPOSAL', 'Ineligible proposal cannot be selected');
          }
          if ((prop.evaluations || []).length === 0) {
            throw new AppError(409, 'NOT_EVALUATED', 'Proposal must be evaluated before selection');
          }

          const sameChallenge = (draft.proposals || []).filter((p) => p.challengeId === ch.id);
          const ranked = rankEligibleProposals(sameChallenge);
          const topId = ranked[0]?.id;
          const overrodeAiRank = Boolean(topId && topId !== prop.id);

          if (overrodeAiRank && (!justification || !String(justification).trim())) {
            throw new AppError(
              400,
              'JUSTIFICATION_REQUIRED',
              'Justification is required when selecting a proposal that is not top-ranked by AI'
            );
          }

          transitionProposal(prop, 'Selected');
          prop.selection = {
            by: req.actor.personaId,
            at: new Date().toISOString(),
            justification: justification ? String(justification).trim() : 'Top ranked proposal',
            overrodeAiRank,
          };

          for (const other of sameChallenge) {
            if (other.id !== prop.id && !['Selected', 'NotSelected', 'Rejected'].includes(other.status)) {
              other.status = 'NotSelected';
            }
          }

          if (ch.status === 'Published') {
            transitionChallenge(ch, 'PilotStage');
          }

          const pilotId = nextId('pl');
          const template = Array.isArray(ch.milestoneTemplate) && ch.milestoneTemplate.length
            ? ch.milestoneTemplate
            : [
                { name: 'Phase 1 Deployment', amount: Math.round(prop.budgetAsk / 2), dueWeek: 4 },
                { name: 'Final Handover', amount: Math.round(prop.budgetAsk / 2), dueWeek: prop.timelineWeeks || 12 },
              ];

          const pilot = {
            id: pilotId,
            challengeId: ch.id,
            proposalId: prop.id,
            startupId: prop.startupId,
            departmentId: ch.departmentId,
            title: ch.title,
            status: 'Active',
            milestones: template.map((m) => ({
              id: nextId('ms'),
              name: m.name,
              amount: Number(m.amount) || 0,
              dueWeek: Number(m.dueWeek) || 4,
              status: 'Pending',
              submission: null,
              validation: null,
              payment: null,
              history: [],
            })),
            kpiReadings: [],
            decision: null,
          };

          draft.pilots.push(pilot);
          auditDetails = {
            challengeId: ch.id,
            startupId: prop.startupId,
            pilotId,
            overrodeAiRank,
            justification: prop.selection.justification,
          };

          return { proposal: prop, pilot };
        },
        {
          actorRole: req.actor.role,
          actorId: req.actor.personaId,
          action: 'PROPOSAL_SELECTED',
          entityType: 'proposal',
          entityId: id,
          get details() {
            return auditDetails;
          },
        }
      );

      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
