import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { getConfig } from '../server/config.js';

export async function tamperDemoAuditEntry(storePath = getConfig().storePath) {
  const raw = await fs.readFile(storePath, 'utf8');
  const store = JSON.parse(raw);
  const entry = (store.auditLog || []).find((item) => item && item.hash);
  if (!entry) throw new Error('No audit entries are available to tamper.');
  entry.details = { ...(entry.details && typeof entry.details === 'object' ? entry.details : {}), demoTampered: true };
  const tmpPath = `${storePath}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  await fs.rename(tmpPath, storePath);
  return { seq: entry.seq, action: entry.action };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  if (!getConfig().demoMode) {
    console.error('demo:tamper is disabled when DEMO_MODE is false.');
    process.exitCode = 1;
  } else {
    const result = await tamperDemoAuditEntry();
    console.log(`Tampered audit entry ${result.seq} (${result.action}). Use Verify integrity to see the broken chain.`);
  }
}
