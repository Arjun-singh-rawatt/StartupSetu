import express from 'express';
import { AppError } from '../middleware/errors.js';
import { requireRole } from '../middleware/requireRole.js';
import { getStore, mutate, nextId } from '../store/store.js';

function visibleRequests(store, departmentId) {
  return (store.adoptionRequests || [])
    .filter((request) => request.fromDepartmentId === departmentId || request.toDepartmentId === departmentId)
    .map((request) => ({
      ...request,
      fromDepartment: store.departments?.find((department) => department.id === request.fromDepartmentId) || null,
      toDepartment: store.departments?.find((department) => department.id === request.toDepartmentId) || null,
      catalogEntry: (store.catalogEntries || []).find((entry) => entry.id === request.catalogEntryId) || null,
    }))
    .sort((left, right) => String(right.at).localeCompare(String(left.at)));
}

export function createCatalogRouter() {
  const router = express.Router();

  router.get('/', requireRole('officer'), async (req, res, next) => {
    try {
      const store = await getStore();
      const query = String(req.query.q || '').trim().toLowerCase();
      const sector = String(req.query.sector || '').trim().toLowerCase();
      const departmentId = String(req.query.departmentId || '').trim();
      const entries = (store.catalogEntries || []).filter((entry) => {
        const matchesQuery = !query || [entry.title, entry.summary, entry.startupName, entry.sector]
          .some((value) => String(value || '').toLowerCase().includes(query));
        const matchesSector = !sector || String(entry.sector || '').toLowerCase() === sector;
        const matchesDepartment = !departmentId || entry.departmentId === departmentId;
        return matchesQuery && matchesSector && matchesDepartment;
      });
      res.json({ entries, departments: store.departments || [], sectors: [...new Set((store.catalogEntries || []).map((entry) => entry.sector).filter(Boolean))].sort() });
    } catch (err) {
      next(err);
    }
  });

  router.get('/adoption-requests', requireRole('officer'), async (req, res, next) => {
    try {
      const store = await getStore();
      res.json({ requests: visibleRequests(store, req.actor.personaId) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', requireRole('officer'), async (req, res, next) => {
    try {
      const store = await getStore();
      const entry = (store.catalogEntries || []).find((item) => item.id === req.params.id);
      if (!entry) throw new AppError(404, 'NOT_FOUND', 'Catalog entry not found');
      res.json({
        entry,
        adoptionRequests: visibleRequests(store, req.actor.personaId).filter((item) => item.catalogEntryId === entry.id),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/adoption-requests', requireRole('officer'), async (req, res, next) => {
    try {
      const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
      if (!note) throw new AppError(400, 'NOTE_REQUIRED', 'Add a note explaining the adoption request');
      const { result } = await mutate((draft) => {
        const entry = (draft.catalogEntries || []).find((item) => item.id === req.params.id);
        if (!entry) throw new AppError(404, 'NOT_FOUND', 'Catalog entry not found');
        if (entry.departmentId === req.actor.personaId) {
          throw new AppError(409, 'SAME_DEPARTMENT', 'Your department already owns this catalog entry');
        }
        draft.adoptionRequests ||= [];
        const existing = draft.adoptionRequests.find((item) => item.catalogEntryId === entry.id
          && item.fromDepartmentId === req.actor.personaId
          && ['Requested', 'Acknowledged'].includes(item.status));
        if (existing) throw new AppError(409, 'ADOPTION_REQUEST_EXISTS', 'Your department already has an active request for this solution');
        const adoptionRequest = {
          id: nextId('ad'),
          catalogEntryId: entry.id,
          fromDepartmentId: req.actor.personaId,
          toDepartmentId: entry.departmentId,
          note,
          status: 'Requested',
          at: new Date().toISOString(),
          acknowledgedAt: null,
          acknowledgedBy: null,
        };
        draft.adoptionRequests.push(adoptionRequest);
        return adoptionRequest;
      }, {
        actorRole: req.actor.role,
        actorId: req.actor.personaId,
        action: 'CATALOG_ADOPTION_REQUESTED',
        entityType: 'catalogEntry',
        entityId: req.params.id,
        details: { fromDepartmentId: req.actor.personaId, note },
      });
      res.status(201).json({ request: result });
    } catch (err) {
      next(err);
    }
  });

  router.post('/adoption-requests/:requestId/acknowledge', requireRole('officer'), async (req, res, next) => {
    try {
      const { result } = await mutate((draft) => {
        const adoptionRequest = (draft.adoptionRequests || []).find((item) => item.id === req.params.requestId);
        if (!adoptionRequest) throw new AppError(404, 'NOT_FOUND', 'Adoption request not found');
        if (adoptionRequest.toDepartmentId !== req.actor.personaId) {
          throw new AppError(403, 'FORBIDDEN', 'Only the owning department can acknowledge this request');
        }
        if (adoptionRequest.status !== 'Requested') {
          throw new AppError(409, 'REQUEST_NOT_PENDING', 'Only pending adoption requests can be acknowledged');
        }
        adoptionRequest.status = 'Acknowledged';
        adoptionRequest.acknowledgedAt = new Date().toISOString();
        adoptionRequest.acknowledgedBy = req.actor.personaId;
        return adoptionRequest;
      }, {
        actorRole: req.actor.role,
        actorId: req.actor.personaId,
        action: 'CATALOG_ADOPTION_ACKNOWLEDGED',
        entityType: 'adoptionRequest',
        entityId: req.params.requestId,
        details: {},
      });
      res.json({ request: result });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
