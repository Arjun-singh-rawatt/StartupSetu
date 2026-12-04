import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { getConfig } from '../config.js';
import { appendAuditEntry } from '../domain/auditChain.js';

let cachedStore = null;
let cachedPath = null;
let writeQueue = Promise.resolve();

async function ensureSeeded(cfg) {
  try {
    await fs.access(cfg.storePath);
  } catch {
    await resetStoreFiles(cfg);
  }
}

export async function resetStoreFiles(cfg = getConfig()) {
  await fs.mkdir(path.dirname(cfg.storePath), { recursive: true });
  const seedRaw = await fs.readFile(cfg.seedPath, 'utf8');
  const tmpPath = `${cfg.storePath}.tmp`;
  await fs.writeFile(tmpPath, seedRaw, 'utf8');
  await fs.rename(tmpPath, cfg.storePath);

  await fs.rm(cfg.uploadsDir, { recursive: true, force: true });
  await fs.mkdir(cfg.uploadsDir, { recursive: true });
  try {
    const files = await fs.readdir(cfg.seedUploadsDir);
    for (const file of files) {
      await fs.copyFile(path.join(cfg.seedUploadsDir, file), path.join(cfg.uploadsDir, file));
    }
  } catch {
    // seed-uploads may be empty
  }
  cachedStore = JSON.parse(seedRaw);
  cachedPath = cfg.storePath;
  return structuredClone(cachedStore);
}

export async function loadStore(cfg = getConfig()) {
  if (cachedStore && cachedPath === cfg.storePath) {
    return cachedStore;
  }
  await ensureSeeded(cfg);
  const raw = await fs.readFile(cfg.storePath, 'utf8');
  cachedStore = JSON.parse(raw);
  cachedPath = cfg.storePath;
  return cachedStore;
}

export function clearStoreCache() {
  cachedStore = null;
  cachedPath = null;
}

export async function getStore(cfg = getConfig()) {
  const store = await loadStore(cfg);
  return structuredClone(store);
}

export function nextId(prefix) {
  const rand = crypto.randomBytes(4).toString('hex');
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

async function atomicWrite(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmpPath, filePath);
}

export function mutate(fn, auditMeta = null, cfg = getConfig()) {
  const run = writeQueue.then(async () => {
    const current = await loadStore(cfg);
    const draft = structuredClone(current);
    const result = await fn(draft);

    if (auditMeta) {
      if (!Array.isArray(draft.auditLog)) {
        draft.auditLog = [];
      }
      appendAuditEntry(draft.auditLog, auditMeta);
    }

    await atomicWrite(cfg.storePath, draft);
    cachedStore = draft;
    cachedPath = cfg.storePath;
    return { result, store: structuredClone(draft) };
  });

  writeQueue = run.catch(() => {});
  return run;
}
