import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { getConfig } from '../config.js';
import { AppError } from './errors.js';

export async function computeFileSha256(filePath) {
  const buf = await fs.readFile(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function resolveSafeUploadPath(uploadsDir, relativeOrName) {
  if (!relativeOrName || typeof relativeOrName !== 'string') return null;
  if (relativeOrName.includes('..') || path.isAbsolute(relativeOrName)) {
    return null;
  }
  const base = path.resolve(uploadsDir);
  const resolved = path.resolve(base, relativeOrName);
  if (!resolved.startsWith(`${base}${path.sep}`) && resolved !== base) {
    return null;
  }
  return resolved;
}

export function createUploadMiddleware(fieldName = 'files', maxCount = 5, getSubdir = null) {
  const allowedExtensions = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.csv', '.xlsx', '.txt']);
  return (req, res, next) => {
    const cfg = getConfig();
    const rawSub = typeof getSubdir === 'function' ? getSubdir(req) : '';
    const safeSub = String(rawSub || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const targetDir = safeSub ? path.join(cfg.uploadsDir, safeSub) : cfg.uploadsDir;
    fsSync.mkdirSync(targetDir, { recursive: true });

    const storage = multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, targetDir),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '').replace(/[^a-zA-Z0-9.]/g, '');
        const unique = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}${ext}`;
        cb(null, unique);
      },
    });

    const upload = multer({
      storage,
      limits: { fileSize: cfg.uploadMaxBytes },
      fileFilter: (_req, file, cb) => {
        const extension = path.extname(file.originalname || '').toLowerCase();
        if (!allowedExtensions.has(extension) || !cfg.allowedMimes.includes(file.mimetype)) {
          return cb(
            new AppError(
              415,
              'UNSUPPORTED_MEDIA_TYPE',
              `Unsupported file type: ${extension || file.mimetype}`
            )
          );
        }
        return cb(null, true);
      },
    }).array(fieldName, maxCount);

    upload(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError(413, 'FILE_TOO_LARGE', 'Uploaded file exceeds 10 MB size limit'));
        }
        return next(new AppError(400, err.code || 'UPLOAD_ERROR', err.message));
      }
      if (err) {
        return next(err);
      }
      return next();
    });
  };
}
