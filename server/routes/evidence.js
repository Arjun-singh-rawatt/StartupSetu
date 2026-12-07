import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getConfig } from '../config.js';
import { getStore } from '../store/store.js';
import { requireRole } from '../middleware/requireRole.js';
import { AppError } from '../middleware/errors.js';
import { computeFileSha256, resolveSafeUploadPath } from '../middleware/upload.js';

function isAuthorizedForPilot(actor, pilot) {
  if (actor.role === 'validator') return true;
  if (actor.role === 'startup') return pilot.startupId === actor.personaId;
  if (actor.role === 'officer') return pilot.departmentId === actor.personaId;
  return false;
}

async function getEvidenceContext(id, actor) {
  const store = await getStore();
  const evidence = (store.evidences || []).find((item) => item.id === id);
  if (!evidence) throw new AppError(404, 'NOT_FOUND', 'Evidence not found');
  const pilot = (store.pilots || []).find((item) => item.id === evidence.pilotId);
  if (!pilot || !isAuthorizedForPilot(actor, pilot)) throw new AppError(404, 'NOT_FOUND', 'Evidence not found');
  const relativePath = evidence.storedName.includes('/') || evidence.storedName.includes('\\')
    ? evidence.storedName
    : path.basename(evidence.storedName);
  const filePath = resolveSafeUploadPath(getConfig().uploadsDir, relativePath);
  if (!filePath) throw new AppError(404, 'FILE_NOT_FOUND', 'Evidence file not found');
  return { evidence, filePath };
}

export function createEvidenceRouter() {
  const router = express.Router();

  router.get('/:id/file', requireRole('officer', 'startup', 'validator'), async (req, res, next) => {
    try {
      const { evidence, filePath } = await getEvidenceContext(req.params.id, req.actor);
      try {
        await fs.access(filePath);
      } catch {
        throw new AppError(404, 'FILE_NOT_FOUND', 'Evidence file not found');
      }
      const safeName = path.basename(evidence.originalName).replace(/[\r\n"\\]/g, '_');
      const fallbackName = safeName.replace(/[^\x20-\x7E]/g, '_');
      const encodedName = encodeURIComponent(safeName).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
      res.setHeader('Content-Type', evidence.mime || 'application/octet-stream');
      res.setHeader('Content-Disposition', `inline; filename="${fallbackName}"; filename*=UTF-8''${encodedName}`);
      res.sendFile(filePath, (err) => {
        if (!err) return;
        if (res.headersSent) {
          res.destroy(err);
        } else {
          next(err);
        }
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/verify', requireRole('officer', 'startup', 'validator'), async (req, res, next) => {
    try {
      const { evidence, filePath } = await getEvidenceContext(req.params.id, req.actor);
      let computedHash;
      try {
        computedHash = await computeFileSha256(filePath);
      } catch {
        throw new AppError(404, 'FILE_NOT_FOUND', 'Evidence file not found');
      }
      res.json({
        evidenceId: evidence.id,
        storedHash: evidence.sha256,
        computedHash,
        matches: computedHash === evidence.sha256,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
