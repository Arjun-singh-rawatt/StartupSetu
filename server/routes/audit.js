import express from 'express';
import { clearStoreCache, getStore } from '../store/store.js';
import { verifyAuditChain } from '../domain/auditChain.js';
import { requireRole } from '../middleware/requireRole.js';

export function createAuditRouter() {
  const router = express.Router();

  router.get('/', requireRole('officer', 'validator'), async (req, res, next) => {
    try {
      const store = await getStore();
      const { entityType, entityId } = req.query;
      let entries = store.auditLog || [];
      if (entityType) {
        entries = entries.filter((e) => e.entityType === entityType);
      }
      if (entityId) {
        entries = entries.filter((e) => e.entityId === entityId);
      }
      res.json({ entries: [...entries].reverse(), total: entries.length });
    } catch (err) {
      next(err);
    }
  });

  router.get('/verify', requireRole('officer', 'validator'), async (req, res, next) => {
    try {
      // Re-read the persisted file so demo:tamper is visible without restarting the server.
      clearStoreCache();
      const store = await getStore();
      const result = verifyAuditChain(store.auditLog || []);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
