import express from 'express';
import { getStore } from '../store/store.js';
import { requireRole } from '../middleware/requireRole.js';
import { AppError } from '../middleware/errors.js';
import { parseKpiCsv, summarizePilotKpis } from '../domain/kpi.js';
import { createUploadMiddleware, computeFileSha256, resolveSafeUploadPath } from '../middleware/upload.js';
import { mutate, nextId } from '../store/store.js';
import { transitionMilestone, transitionPilot } from '../domain/stateMachine.js';
import { getConfig } from '../config.js';
import { computeDecisionPack } from '../domain/decisionPack.js';

function getVisiblePilots(store, actor) {
  const pilots = store.pilots || [];
  if (actor.role === 'startup') {
    return pilots.filter((pilot) => pilot.startupId === actor.personaId);
  }
  if (actor.role === 'validator') {
    return pilots.filter((pilot) => (pilot.milestones || []).some((milestone) => milestone.status === 'Submitted'));
  }
  return pilots.filter((pilot) => pilot.departmentId === actor.personaId);
}

function expandPilot(store, pilot) {
  const challenge = (store.challenges || []).find((item) => item.id === pilot.challengeId) || null;
  const proposal = (store.proposals || []).find((item) => item.id === pilot.proposalId) || null;
  const startup = (store.startups || []).find((item) => item.id === pilot.startupId) || null;
  const milestones = (pilot.milestones || []).map((milestone) => {
    const isResubmission = milestone.status === 'ChangesRequested';
    const activeSubmission = isResubmission
      ? milestone.resubmissionDraft || { evidenceIds: [], kpiReadingIds: [] }
      : milestone.submission;
    const previousEvidence = isResubmission
      ? (milestone.submission?.evidenceIds || []).map((id) => (store.evidences || []).find((item) => item.id === id)).filter(Boolean)
      : [];
    const previousKpiReadings = isResubmission
      ? (milestone.submission?.kpiReadingIds || []).map((id) => (pilot.kpiReadings || []).find((item) => item.id === id)).filter(Boolean)
      : [];
    return {
      ...milestone,
      evidence: (activeSubmission?.evidenceIds || [])
        .map((id) => (store.evidences || []).find((item) => item.id === id))
        .filter(Boolean),
      kpiReadings: (activeSubmission?.kpiReadingIds || [])
        .map((id) => (pilot.kpiReadings || []).find((item) => item.id === id))
        .filter(Boolean),
      previousEvidence,
      previousKpiReadings,
      history: (milestone.history || []).map((event) => ({
        ...event,
        previousEvidence: (event.previousSubmission?.evidenceIds || [])
          .map((id) => (store.evidences || []).find((item) => item.id === id))
          .filter(Boolean),
        previousKpiReadings: (event.previousSubmission?.kpiReadingIds || [])
          .map((id) => (pilot.kpiReadings || []).find((item) => item.id === id))
          .filter(Boolean),
      })),
      activeSubmission,
    };
  });
  return {
    ...pilot,
    milestones,
    challenge,
    proposal: proposal
      ? { id: proposal.id, solutionTitle: proposal.solutionTitle, budgetAsk: proposal.budgetAsk }
      : null,
    startup: startup ? { id: startup.id, name: startup.name } : null,
    kpiSummary: summarizePilotKpis(challenge?.kpis || [], pilot.kpiReadings || []),
    decisionPack: computeDecisionPack(pilot, challenge, proposal),
  };
}

function findVisiblePilot(store, actor, pilotId) {
  return getVisiblePilots(store, actor).find((item) => item.id === pilotId);
}

function findReadablePilot(store, actor, pilotId) {
  const pilot = (store.pilots || []).find((item) => item.id === pilotId);
  if (!pilot) throw new AppError(404, 'NOT_FOUND', 'Pilot not found');
  if (actor.role === 'startup' && pilot.startupId !== actor.personaId) {
    throw new AppError(403, 'FORBIDDEN', 'Startup can only access its own pilots');
  }
  if (actor.role === 'officer' && pilot.departmentId !== actor.personaId) {
    throw new AppError(403, 'FORBIDDEN', 'Officer can only access pilots for its department');
  }
  if (actor.role === 'validator' && !(pilot.milestones || []).some((milestone) => milestone.status === 'Submitted')) {
    throw new AppError(404, 'NOT_FOUND', 'Pilot not found');
  }
  return pilot;
}

function findEditableMilestone(store, actor, pilotId, milestoneId) {
  const pilot = findVisiblePilot(store, actor, pilotId);
  if (!pilot) throw new AppError(404, 'NOT_FOUND', 'Pilot not found');
  if (actor.role !== 'startup') throw new AppError(403, 'FORBIDDEN', 'Only the pilot startup can update milestone evidence');
  if (pilot.status !== 'Active') throw new AppError(409, 'PILOT_NOT_ACTIVE', 'Pilot is not active');
  const milestone = (pilot.milestones || []).find((item) => item.id === milestoneId);
  if (!milestone) throw new AppError(404, 'NOT_FOUND', 'Milestone not found');
  if (!['Pending', 'ChangesRequested'].includes(milestone.status)) {
    throw new AppError(409, 'MILESTONE_NOT_EDITABLE', 'Milestone is not open for startup updates');
  }
  const challenge = (store.challenges || []).find((item) => item.id === pilot.challengeId);
  if (!challenge) throw new AppError(409, 'CHALLENGE_NOT_FOUND', 'Pilot challenge is missing');
  return { pilot, milestone, challenge };
}

function ensureSubmission(milestone) {
  if (!milestone.submission) {
    milestone.submission = { submittedAt: null, note: '', evidenceIds: [], kpiReadingIds: [] };
  }
  milestone.submission.evidenceIds ||= [];
  milestone.submission.kpiReadingIds ||= [];
  return milestone.submission;
}

function ensureWorkingSubmission(milestone) {
  if (milestone.status !== 'ChangesRequested') return ensureSubmission(milestone);
  if (!milestone.resubmissionDraft) {
    milestone.resubmissionDraft = {
      submittedAt: null,
      note: '',
      evidenceIds: [],
      kpiReadingIds: [],
    };
  }
  milestone.resubmissionDraft.evidenceIds ||= [];
  milestone.resubmissionDraft.kpiReadingIds ||= [];
  return milestone.resubmissionDraft;
}

async function verifyMilestoneEvidence(store, milestone) {
  return Promise.all((milestone.submission?.evidenceIds || []).map(async (evidenceId) => {
    const evidence = (store.evidences || []).find((item) => item.id === evidenceId);
    if (!evidence) return { evidenceId, storedHash: null, computedHash: null, matches: false };
    const filePath = resolveSafeUploadPath(getConfig().uploadsDir, evidence.storedName);
    let computedHash = null;
    if (filePath) {
      try {
        computedHash = await computeFileSha256(filePath);
      } catch {
        computedHash = null;
      }
    }
    return {
      evidenceId,
      storedHash: evidence.sha256,
      computedHash,
      matches: Boolean(computedHash && computedHash === evidence.sha256),
    };
  }));
}

function normalizeKpiReading(reading, challenge, pilot, milestone, store) {
  if (!reading || typeof reading !== 'object') throw new AppError(400, 'INVALID_KPI_READING', 'Each KPI reading must be an object');
  const kpi = (challenge.kpis || []).find((item) => item.id === reading.kpiId);
  if (!kpi) throw new AppError(400, 'INVALID_KPI', `Unknown KPI '${reading.kpiId}'`);
  if (reading.value === null || typeof reading.value === 'boolean' || typeof reading.value === 'object'
    || (typeof reading.value === 'string' && !reading.value.trim())) {
    throw new AppError(400, 'INVALID_KPI_VALUE', `Invalid numeric value for KPI '${reading.kpiId}'`);
  }
  const value = Number(reading.value);
  if (!Number.isFinite(value)) throw new AppError(400, 'INVALID_KPI_VALUE', `Invalid numeric value for KPI '${reading.kpiId}'`);
  const measuredAtInput = reading.measuredAt;
  const isDateOnly = typeof measuredAtInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(measuredAtInput);
  const measuredAt = measuredAtInput ? new Date(measuredAtInput) : new Date();
  if (Number.isNaN(measuredAt.getTime())) throw new AppError(400, 'INVALID_MEASURED_AT', `Invalid measuredAt for KPI '${reading.kpiId}'`);
  let evidenceId = null;
  if (reading.evidenceId) {
    const evidence = (store.evidences || []).find((item) => item.id === reading.evidenceId);
    const workingSubmission = milestone.status === 'ChangesRequested'
      ? milestone.resubmissionDraft
      : milestone.submission;
    if (!evidence || evidence.pilotId !== pilot.id || evidence.milestoneId !== milestone.id
      || !workingSubmission?.evidenceIds?.includes(evidence.id)) {
      throw new AppError(400, 'INVALID_EVIDENCE', 'KPI evidence must belong to this pilot milestone');
    }
    evidenceId = evidence.id;
  }
  return {
    id: nextId('kp'),
    kpiId: kpi.id,
    milestoneId: milestone.id,
    value,
    measuredAt: isDateOnly ? measuredAtInput : measuredAt.toISOString(),
    note: String(reading.note || '').trim(),
    evidenceId,
    review: null,
  };
}

export function createPilotsRouter() {
  const router = express.Router();
  const uploadEvidence = createUploadMiddleware('files', 5, (req) => req.params.pilotId);

  router.get('/', requireRole('officer', 'startup', 'validator'), async (req, res, next) => {
    try {
      const store = await getStore();
      const pilots = getVisiblePilots(store, req.actor).map((pilot) => expandPilot(store, pilot));
      res.json({ pilots });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', requireRole('officer', 'startup', 'validator'), async (req, res, next) => {
    try {
      const store = await getStore();
      const pilot = findReadablePilot(store, req.actor, req.params.id);
      res.json({ pilot: expandPilot(store, pilot) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/milestones', requireRole('officer', 'startup', 'validator'), async (req, res, next) => {
    try {
      const store = await getStore();
      const pilot = findReadablePilot(store, req.actor, req.params.id);
      res.json({
        pilotId: pilot.id,
        milestones: (pilot.milestones || []).map((milestone) => ({ ...milestone })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:pilotId/milestones/:milestoneId/evidence', requireRole('startup'), async (req, res, next) => {
    try {
      const store = await getStore();
      findEditableMilestone(store, req.actor, req.params.pilotId, req.params.milestoneId);
      uploadEvidence(req, res, async (uploadError) => {
        if (uploadError) return next(uploadError);
        try {
          if (!req.files?.length) throw new AppError(400, 'FILES_REQUIRED', 'At least one evidence file is required');
          const evidenceRecords = await Promise.all(req.files.map(async (file) => ({
            id: nextId('evd'),
            pilotId: req.params.pilotId,
            milestoneId: req.params.milestoneId,
            originalName: file.originalname,
            storedName: `${req.params.pilotId}/${file.filename}`,
            mime: file.mimetype,
            size: file.size,
            sha256: await computeFileSha256(file.path),
            uploadedBy: req.actor.personaId,
            uploadedAt: new Date().toISOString(),
          })));
          const { result } = await mutate((draft) => {
            const { milestone } = findEditableMilestone(draft, req.actor, req.params.pilotId, req.params.milestoneId);
            draft.evidences ||= [];
            draft.evidences.push(...evidenceRecords);
            const submission = ensureWorkingSubmission(milestone);
            submission.evidenceIds.push(...evidenceRecords.map((item) => item.id));
            return { evidence: evidenceRecords, submission };
          }, {
            actorRole: req.actor.role,
            actorId: req.actor.personaId,
            action: 'MILESTONE_EVIDENCE_UPLOADED',
            entityType: 'milestone',
            entityId: req.params.milestoneId,
            details: { pilotId: req.params.pilotId, evidenceIds: evidenceRecords.map((item) => item.id) },
          });
          res.status(201).json(result);
        } catch (err) {
          next(err);
        }
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:pilotId/milestones/:milestoneId/kpi-readings/csv', requireRole('startup'), async (req, res, next) => {
    try {
      const store = await getStore();
      const { pilot, milestone, challenge } = findEditableMilestone(store, req.actor, req.params.pilotId, req.params.milestoneId);
      const parsed = parseKpiCsv(req.body?.csvText, (challenge.kpis || []).map((item) => item.id));
      const readings = [];
      const errors = [...parsed.errors];
      for (let i = 0; i < parsed.readings.length; i += 1) {
        try {
          readings.push(normalizeKpiReading(parsed.readings[i], challenge, pilot, milestone, store));
        } catch (err) {
          errors.push({ row: parsed.readings[i].row || i + 2, error: err.message });
        }
      }
      if (readings.length) {
        await mutate((draft) => {
          const { pilot: currentPilot, milestone: currentMilestone } = findEditableMilestone(draft, req.actor, req.params.pilotId, req.params.milestoneId);
          currentPilot.kpiReadings ||= [];
          currentPilot.kpiReadings.push(...readings);
          ensureWorkingSubmission(currentMilestone).kpiReadingIds.push(...readings.map((item) => item.id));
        }, {
          actorRole: req.actor.role,
          actorId: req.actor.personaId,
          action: 'MILESTONE_KPI_READINGS_IMPORTED',
          entityType: 'milestone',
          entityId: req.params.milestoneId,
          details: { pilotId: req.params.pilotId, imported: readings.length, errorCount: errors.length },
        });
      }
      res.json({ readings, errors, imported: readings.length });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:pilotId/milestones/:milestoneId/kpi-readings', requireRole('startup'), async (req, res, next) => {
    try {
      const store = await getStore();
      const { pilot, milestone, challenge } = findEditableMilestone(store, req.actor, req.params.pilotId, req.params.milestoneId);
      const inputs = Array.isArray(req.body?.readings) ? req.body.readings : [req.body || {}];
      if (!inputs.length) throw new AppError(400, 'READINGS_REQUIRED', 'At least one KPI reading is required');
      const readings = inputs.map((reading) => normalizeKpiReading(reading, challenge, pilot, milestone, store));
      const { result } = await mutate((draft) => {
        const { pilot: currentPilot, milestone: currentMilestone } = findEditableMilestone(draft, req.actor, req.params.pilotId, req.params.milestoneId);
        currentPilot.kpiReadings ||= [];
        currentPilot.kpiReadings.push(...readings);
        ensureWorkingSubmission(currentMilestone).kpiReadingIds.push(...readings.map((item) => item.id));
        return readings;
      }, {
        actorRole: req.actor.role,
        actorId: req.actor.personaId,
        action: 'MILESTONE_KPI_READING_RECORDED',
        entityType: 'milestone',
        entityId: req.params.milestoneId,
        details: { pilotId: req.params.pilotId, readingIds: readings.map((item) => item.id) },
      });
      res.status(201).json({ readings: result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:pilotId/milestones/:milestoneId/submit', requireRole('startup'), async (req, res, next) => {
    try {
      const { result } = await mutate((draft) => {
        const { milestone } = findEditableMilestone(draft, req.actor, req.params.pilotId, req.params.milestoneId);
        const isResubmission = milestone.status === 'ChangesRequested';
        const submission = ensureWorkingSubmission(milestone);
        if (submission.evidenceIds.length === 0) throw new AppError(409, 'EVIDENCE_REQUIRED', 'Upload at least one evidence file before submitting');
        if (submission.kpiReadingIds.length === 0) throw new AppError(409, 'KPI_READINGS_REQUIRED', 'Record at least one KPI reading before submitting');
        const previousSubmission = isResubmission ? structuredClone(milestone.submission) : null;
        const previousValidation = isResubmission ? structuredClone(milestone.validation) : null;
        transitionMilestone(milestone, 'Submitted');
        if (isResubmission) {
          milestone.history ||= [];
          milestone.history.push({
            status: 'Resubmitted',
            at: new Date().toISOString(),
            actorId: req.actor.personaId,
            previousSubmission,
            previousValidation,
          });
          milestone.submission = submission;
          delete milestone.resubmissionDraft;
          milestone.validation = null;
        }
        submission.submittedAt = new Date().toISOString();
        submission.note = String(req.body?.note || '').trim();
        milestone.history ||= [];
        milestone.history.push({ status: 'Submitted', at: submission.submittedAt, actorId: req.actor.personaId, note: submission.note });
        return milestone;
      }, {
        actorRole: req.actor.role,
        actorId: req.actor.personaId,
        action: 'MILESTONE_SUBMITTED',
        entityType: 'milestone',
        entityId: req.params.milestoneId,
        details: { pilotId: req.params.pilotId },
      });
      res.json({ milestone: result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:pilotId/milestones/:milestoneId/kpi-reviews', requireRole('validator'), async (req, res, next) => {
    try {
      const inputs = Array.isArray(req.body?.reviews) ? req.body.reviews : [];
      if (!inputs.length) throw new AppError(400, 'REVIEWS_REQUIRED', 'At least one KPI review is required');
      if (inputs.some((input) => !input || typeof input !== 'object' || Array.isArray(input)
        || typeof input.readingId !== 'string' || !input.readingId.trim())) {
        throw new AppError(400, 'INVALID_KPI_REVIEW', 'Each KPI review must include a readingId');
      }
      const { result } = await mutate((draft) => {
        const pilot = findVisiblePilot(draft, req.actor, req.params.pilotId);
        if (!pilot) throw new AppError(404, 'NOT_FOUND', 'Pilot not found');
        const milestone = (pilot.milestones || []).find((item) => item.id === req.params.milestoneId);
        if (!milestone) throw new AppError(404, 'NOT_FOUND', 'Milestone not found');
        if (milestone.status !== 'Submitted') throw new AppError(409, 'MILESTONE_NOT_SUBMITTED', 'Only submitted milestones can be reviewed');
        const readingIds = new Set(milestone.submission?.kpiReadingIds || []);
        const allowedOutcomes = new Set(['Supported', 'Not supported', 'Cannot verify']);
        const at = new Date().toISOString();
        const updated = inputs.map((input) => {
          const reading = (pilot.kpiReadings || []).find((item) => item.id === input.readingId && readingIds.has(item.id));
          if (!reading) throw new AppError(404, 'KPI_READING_NOT_FOUND', `KPI reading '${input.readingId}' not found`);
          if (!allowedOutcomes.has(input.outcome)) throw new AppError(400, 'INVALID_REVIEW_OUTCOME', 'Select Supported, Not supported, or Cannot verify');
          const note = String(input.note || '').trim();
          if (!note) throw new AppError(400, 'KPI_REVIEW_NOTE_REQUIRED', 'Add a note for each KPI review');
          reading.review = {
            by: req.actor.personaId,
            at,
            outcome: input.outcome,
            note,
          };
          return reading;
        });
        return updated;
      }, {
        actorRole: req.actor.role,
        actorId: req.actor.personaId,
        action: 'MILESTONE_KPI_REVIEWED',
        entityType: 'milestone',
        entityId: req.params.milestoneId,
        details: { pilotId: req.params.pilotId, readingIds: inputs.map((item) => item.readingId) },
      });
      res.json({ readings: result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:pilotId/milestones/:milestoneId/validation', requireRole('validator'), async (req, res, next) => {
    try {
      const outcome = req.body?.outcome;
      const allowedOutcomes = new Set(['Validate', 'Request changes', 'Reject']);
      if (!allowedOutcomes.has(outcome)) throw new AppError(400, 'INVALID_VALIDATION_OUTCOME', 'Select Validate, Request changes, or Reject');
      if (Array.isArray(req.body?.reasons) && req.body.reasons.some((reason) => typeof reason !== 'string')) {
        throw new AppError(400, 'INVALID_REASONS', 'Each reason must be text');
      }
      const reasons = Array.isArray(req.body?.reasons)
        ? req.body.reasons.map((reason) => reason.trim()).filter(Boolean)
        : String(req.body?.reasons || '').split(/\r?\n/).map((reason) => reason.trim()).filter(Boolean);
      if (outcome !== 'Validate' && reasons.length === 0) {
        throw new AppError(400, 'REASONS_REQUIRED', 'Reasons are required to request changes or reject a milestone');
      }

      const { result } = await mutate(async (draft) => {
        const pilot = findVisiblePilot(draft, req.actor, req.params.pilotId);
        if (!pilot) throw new AppError(404, 'NOT_FOUND', 'Pilot not found');
        const milestone = (pilot.milestones || []).find((item) => item.id === req.params.milestoneId);
        if (!milestone) throw new AppError(404, 'NOT_FOUND', 'Milestone not found');
        if (milestone.status !== 'Submitted') throw new AppError(409, 'MILESTONE_NOT_SUBMITTED', 'Only submitted milestones can be validated');
        if (!req.body?.submissionRevision || req.body.submissionRevision !== milestone.submission?.submittedAt) {
          throw new AppError(409, 'SUBMISSION_CHANGED', 'This milestone submission changed. Refresh and review the current submission.');
        }
        const evidenceChecks = await verifyMilestoneEvidence(draft, milestone);

        if (outcome === 'Validate') {
          if (evidenceChecks.length === 0) throw new AppError(409, 'EVIDENCE_REQUIRED', 'Attach evidence before validating the milestone');
          const mismatch = evidenceChecks.find((check) => !check.matches);
          if (mismatch) throw new AppError(409, 'EVIDENCE_HASH_MISMATCH', 'Milestone has missing evidence or an integrity mismatch', { evidenceId: mismatch.evidenceId });
          const readings = (pilot.kpiReadings || []).filter((reading) => (milestone.submission?.kpiReadingIds || []).includes(reading.id));
          if (readings.length === 0) throw new AppError(409, 'KPI_READINGS_REQUIRED', 'Record KPI readings before validating the milestone');
          const unreviewed = readings.find((reading) => !reading.review?.outcome || !reading.review?.by);
          if (unreviewed) throw new AppError(409, 'KPI_UNREVIEWED', 'Review every KPI reading before validating the milestone', { readingId: unreviewed.id });
          const checklist = req.body?.checklist || {};
          const requiredChecks = ['evidenceRelevant', 'datesConsistent', 'readingsPlausible', 'noIntegrityMismatch'];
          const missingCheck = requiredChecks.find((key) => checklist[key] !== true);
          if (missingCheck) throw new AppError(409, 'CHECKLIST_INCOMPLETE', 'All validation checklist items must be confirmed', { item: missingCheck });
        }

        const at = new Date().toISOString();
        const statusByOutcome = { Validate: 'Validated', 'Request changes': 'ChangesRequested', Reject: 'Rejected' };
        transitionMilestone(milestone, statusByOutcome[outcome]);
        milestone.validation = {
          by: req.actor.personaId,
          at,
          outcome,
          reasons,
          checklist: req.body?.checklist || {},
          evidenceChecks,
        };
        milestone.history ||= [];
        milestone.history.push({ status: milestone.status, at, actorId: req.actor.personaId, reasons });
        return milestone;
      }, {
        actorRole: req.actor.role,
        actorId: req.actor.personaId,
        action: 'MILESTONE_VALIDATION_RECORDED',
        entityType: 'milestone',
        entityId: req.params.milestoneId,
        details: { pilotId: req.params.pilotId, outcome, reasons },
      });
      res.json({ milestone: result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:pilotId/milestones/:milestoneId/payment', requireRole('officer'), async (req, res, next) => {
    try {
      const { result } = await mutate((draft) => {
        const pilot = findVisiblePilot(draft, req.actor, req.params.pilotId);
        if (!pilot) throw new AppError(404, 'NOT_FOUND', 'Pilot not found');
        if (pilot.status === 'Terminated') throw new AppError(409, 'PILOT_TERMINATED', 'Payments are blocked for a terminated pilot');
        if (!['Active', 'Completed', 'Decided'].includes(pilot.status)) {
          throw new AppError(409, 'PILOT_NOT_PAYABLE', 'Payments can only be released before termination');
        }
        const milestone = (pilot.milestones || []).find((item) => item.id === req.params.milestoneId);
        if (!milestone) throw new AppError(404, 'NOT_FOUND', 'Milestone not found');
        if (milestone.payment) throw new AppError(409, 'PAYMENT_ALREADY_RELEASED', 'Payment has already been released for this milestone');
        if (milestone.status !== 'Validated') {
          throw new AppError(409, 'MILESTONE_NOT_VALIDATED', 'Milestone must be validated before payment release');
        }
        transitionMilestone(milestone, 'PaymentReleased');
        milestone.payment = {
          releasedBy: req.actor.personaId,
          at: new Date().toISOString(),
          ref: `PAY-${nextId('ref')}`,
          amount: Number(milestone.amount) || 0,
        };
        return { pilotId: pilot.id, milestoneId: milestone.id, payment: milestone.payment };
      }, {
        actorRole: req.actor.role,
        actorId: req.actor.personaId,
        action: 'MILESTONE_PAYMENT_RELEASED',
        entityType: 'milestone',
        entityId: req.params.milestoneId,
        details: { pilotId: req.params.pilotId },
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:pilotId/terminate', requireRole('officer'), async (req, res, next) => {
    try {
      const reason = String(req.body?.reason || '').trim();
      if (!reason) throw new AppError(400, 'REASON_REQUIRED', 'A reason is required to terminate a pilot');
      const { result } = await mutate((draft) => {
        const pilot = findVisiblePilot(draft, req.actor, req.params.pilotId);
        if (!pilot) throw new AppError(404, 'NOT_FOUND', 'Pilot not found');
        transitionPilot(pilot, 'Terminated');
        pilot.termination = {
          by: req.actor.personaId,
          at: new Date().toISOString(),
          reason,
        };
        return pilot;
      }, {
        actorRole: req.actor.role,
        actorId: req.actor.personaId,
        action: 'PILOT_TERMINATED',
        entityType: 'pilot',
        entityId: req.params.pilotId,
        details: { reason },
      });
      res.json({ pilot: result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:pilotId/complete', requireRole('officer'), async (req, res, next) => {
    try {
      const { result } = await mutate((draft) => {
        const pilot = findVisiblePilot(draft, req.actor, req.params.pilotId);
        if (!pilot) throw new AppError(404, 'NOT_FOUND', 'Pilot not found');
        if (pilot.status !== 'Active') throw new AppError(409, 'PILOT_NOT_ACTIVE', 'Only active pilots can be completed');
        if (!(pilot.milestones || []).length
          || pilot.milestones.some((milestone) => !['Validated', 'PaymentReleased'].includes(milestone.status))) {
          throw new AppError(409, 'MILESTONES_NOT_VALIDATED', 'Every milestone must be validated before completing the pilot');
        }
        transitionPilot(pilot, 'Completed');
        pilot.completedAt = new Date().toISOString();
        return pilot;
      }, {
        actorRole: req.actor.role,
        actorId: req.actor.personaId,
        action: 'PILOT_COMPLETED',
        entityType: 'pilot',
        entityId: req.params.pilotId,
      });
      const store = await getStore();
      res.json({ pilot: expandPilot(store, result) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:pilotId/decision', requireRole('officer'), async (req, res, next) => {
    try {
      const outcome = req.body?.outcome;
      if (!['Scale', 'Extend', 'DoNotScale'].includes(outcome)) {
        throw new AppError(400, 'INVALID_DECISION', 'Choose Scale, Extend, or Do not scale');
      }
      const justification = typeof req.body?.justification === 'string' ? req.body.justification.trim() : '';
      if (!justification) throw new AppError(400, 'JUSTIFICATION_REQUIRED', 'A decision justification is required');
      let catalogEntryId = null;

      const { result } = await mutate((draft) => {
        const pilot = findVisiblePilot(draft, req.actor, req.params.pilotId);
        if (!pilot) throw new AppError(404, 'NOT_FOUND', 'Pilot not found');
        if (!['Completed', 'Terminated'].includes(pilot.status)) {
          throw new AppError(409, 'PILOT_NOT_READY_FOR_DECISION', 'Complete all pilot milestones before recording a decision');
        }
        if (pilot.status === 'Terminated' && outcome !== 'DoNotScale') {
          throw new AppError(409, 'TERMINATED_PILOT_DECISION', 'A terminated pilot can only be marked Do not scale');
        }
        if (pilot.status === 'Completed' && (!(pilot.milestones || []).length
          || pilot.milestones.some((milestone) => !['Validated', 'PaymentReleased'].includes(milestone.status)))) {
          throw new AppError(409, 'MILESTONES_NOT_VALIDATED', 'Every milestone must be validated before recording a decision');
        }

        const challenge = (draft.challenges || []).find((item) => item.id === pilot.challengeId);
        const proposal = (draft.proposals || []).find((item) => item.id === pilot.proposalId);
        const pack = computeDecisionPack(pilot, challenge, proposal);
        if (outcome !== pack.recommendation.outcome && !justification) {
          throw new AppError(400, 'JUSTIFICATION_REQUIRED', 'A justification is required when overriding the recommendation');
        }

        const extensionInputs = outcome === 'Extend' ? req.body?.extensionMilestones : [];
        if (outcome === 'Extend' && (!Array.isArray(extensionInputs) || extensionInputs.length === 0)) {
          throw new AppError(400, 'EXTENSION_MILESTONES_REQUIRED', 'Add at least one milestone for an extension');
        }
        const extensionMilestones = (extensionInputs || []).map((input) => {
          if (!input || typeof input.name !== 'string' || !input.name.trim()) {
            throw new AppError(400, 'INVALID_EXTENSION_MILESTONE', 'Each extension milestone needs a name');
          }
          const amount = Number(input.amount);
          const dueWeek = Number(input.dueWeek);
          if (!Number.isFinite(amount) || amount < 0 || !Number.isInteger(dueWeek) || dueWeek < 1) {
            throw new AppError(400, 'INVALID_EXTENSION_MILESTONE', 'Each extension milestone needs a non-negative amount and positive due week');
          }
          return {
            id: nextId('ms'),
            name: input.name.trim(),
            amount,
            dueWeek,
            status: 'Pending',
            submission: null,
            validation: null,
            payment: null,
            history: [],
          };
        });

        const at = new Date().toISOString();
        const decision = {
          pilotId: pilot.id,
          outcome,
          justification,
          pack,
          by: req.actor.personaId,
          at,
        };
        pilot.decisionHistory ||= [];
        pilot.decisionHistory.push(decision);
        pilot.decision = decision;

        if (outcome === 'Extend') {
          transitionPilot(pilot, 'Active');
          pilot.milestones.push(...extensionMilestones);
          pilot.extensionBudget = (Number(pilot.extensionBudget) || 0)
            + extensionMilestones.reduce((sum, milestone) => sum + milestone.amount, 0);
        } else {
          transitionPilot(pilot, 'Decided');
          if (outcome === 'Scale') {
            draft.catalogEntries ||= [];
            if (draft.catalogEntries.some((entry) => entry.pilotId === pilot.id)) {
              throw new AppError(409, 'CATALOG_ENTRY_EXISTS', 'A catalog entry already exists for this pilot');
            }
            const startup = (draft.startups || []).find((item) => item.id === pilot.startupId);
            catalogEntryId = nextId('cat');
            decision.catalogEntryId = catalogEntryId;
            draft.catalogEntries.push({
              id: catalogEntryId,
              pilotId: pilot.id,
              departmentId: pilot.departmentId,
              startupId: pilot.startupId,
              startupName: startup?.name || 'Startup',
              title: pilot.title,
              sector: challenge?.sector || 'Unspecified',
              summary: proposal?.proposedSolution || proposal?.solutionTitle || pilot.title,
              kpiOutcomes: pack.kpis.map((kpi) => ({
                id: kpi.id,
                name: kpi.name,
                unit: kpi.unit,
                value: kpi.value,
                target: kpi.target,
                achievementPct: kpi.achievementPct,
                validatorOutcomes: kpi.validatorOutcomes,
              })),
              cost: pack.budget.approved,
              validatedBy: [...new Set((pilot.milestones || []).map((milestone) => milestone.validation?.by).filter(Boolean))].join(', '),
              createdAt: at,
            });
          }
        }
        return pilot;
      }, {
        actorRole: req.actor.role,
        actorId: req.actor.personaId,
        action: 'PILOT_DECISION_RECORDED',
        entityType: 'pilot',
        entityId: req.params.pilotId,
        get details() { return { outcome, justification, catalogEntryId }; },
      });
      const store = await getStore();
      res.json({ pilot: expandPilot(store, result) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
