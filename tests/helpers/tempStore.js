import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { clearStoreCache, resetStoreFiles } from '../../server/store/store.js';

export async function createTempEnv() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'startupsetu-test-'));
  const storePath = path.join(dir, 'store.json');
  const uploadsDir = path.join(dir, 'uploads');

  process.env.STORE_PATH = storePath;
  process.env.UPLOADS_DIR = uploadsDir;
  process.env.DEMO_MODE = 'true';
  process.env.SESSION_SECRET = 'test-secret-key';
  process.env.ADMIN_DEMO_CODE = 'test-admin-demo-code';

  clearStoreCache();
  await resetStoreFiles();

  return {
    dir,
    storePath,
    uploadsDir,
    async cleanup() {
      clearStoreCache();
      await fs.rm(dir, { recursive: true, force: true });
    },
  };
}
