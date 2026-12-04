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

export function createUploadMiddleware(fieldName = 'files', maxCount = 5) {
  return (req, res, next) => {
    const cfg = getConfig();
    fsSync.mkdirSync(cfg.uploadsDir, { recursive: true });

    const storage = multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, cfg.uploadsDir),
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
        if (!cfg.allowedMimes.includes(file.mimetype)) {
          return cb(
            new AppError(
              415,
              'UNSUPPORTED_MEDIA_TYPE',
              `Unsupported file type: ${file.mimetype}`
            )
          );
        }
        return cb(null, true);
      },
    }).array(fieldName, maxCount);

    upload(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError(413, 'FILE_TOO_LARGE', 'Uploaded file exceeds size limit'));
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
