import express from 'express';
import { getStore, mutate } from '../store/store.js';
import { requireRole } from '../middleware/requireRole.js';
import { AppError } from '../middleware/errors.js';

export function createStartupsRouter() {
  const router = express.Router();

  router.get('/me', requireRole('startup'), async (req, res, next) => {
    try {
      const store = await getStore();
      const startup = (store.startups || []).find((s) => s.id === req.actor.personaId);
      if (!startup) {
        throw new AppError(404, 'NOT_FOUND', 'Startup profile not found');
      }
      res.json({ startup });
    } catch (err) {
      next(err);
    }
  });

  router.put('/me', requireRole('startup'), async (req, res, next) => {
    try {
      const body = req.body || {};
      const { result } = await mutate(
        (draft) => {
          const st = (draft.startups || []).find((s) => s.id === req.actor.personaId);
          if (!st) throw new AppError(404, 'NOT_FOUND', 'Startup profile not found');

          if (body.name !== undefined) st.name = String(body.name).trim() || st.name;
          if (body.dpiitRecognised !== undefined) st.dpiitRecognised = Boolean(body.dpiitRecognised);
          if (body.incorporationYear !== undefined) st.incorporationYear = Number(body.incorporationYear) || st.incorporationYear;
          if (body.annualTurnover !== undefined) st.annualTurnover = Number(body.annualTurnover) || 0;
          if (Array.isArray(body.certifications)) st.certifications = body.certifications.map((c) => String(c).trim()).filter(Boolean);
          if (Array.isArray(body.sectors)) st.sectors = body.sectors.map((c) => String(c).trim()).filter(Boolean);
          if (body.teamSize !== undefined) st.teamSize = Number(body.teamSize) || st.teamSize;
          if (body.priorGovWork !== undefined) st.priorGovWork = Number(body.priorGovWork) || 0;
          if (body.profileText !== undefined) st.profileText = String(body.profileText);
          if (body.website !== undefined) st.website = String(body.website);
          return st;
        },
        {
          actorRole: req.actor.role,
          actorId: req.actor.personaId,
          action: 'STARTUP_PROFILE_UPDATED',
          entityType: 'startup',
          entityId: req.actor.personaId,
        }
      );
      res.json({ startup: result });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
