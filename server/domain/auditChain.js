import crypto from 'node:crypto';

export const GENESIS_HASH = '0'.repeat(64);

function canonicalize(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalize(value[k])}`).join(',')}}`;
}

export function computeEntryHash(entry) {
  const payload = {
    seq: entry.seq,
    ts: entry.ts,
    actorRole: entry.actorRole,
    actorId: entry.actorId,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    details: entry.details ?? {},
    prevHash: entry.prevHash,
  };
  return crypto.createHash('sha256').update(canonicalize(payload)).digest('hex');
}

export function appendAuditEntry(auditLog, { actorRole, actorId, action, entityType, entityId, details = {}, ts }) {
  const prev = auditLog.length > 0 ? auditLog[auditLog.length - 1] : null;
  const seq = prev ? prev.seq + 1 : 1;
  const prevHash = prev ? prev.hash : GENESIS_HASH;
  const entry = {
    seq,
    ts: ts || new Date().toISOString(),
    actorRole,
    actorId,
    action,
    entityType,
    entityId,
    details,
    prevHash,
  };
  entry.hash = computeEntryHash(entry);
  auditLog.push(entry);
  return entry;
}

export function verifyAuditChain(auditLog) {
  if (!Array.isArray(auditLog)) {
    return { valid: false, brokenAtSeq: 1, reason: 'Audit log is not an array' };
  }
  let expectedPrevHash = GENESIS_HASH;
  for (let i = 0; i < auditLog.length; i += 1) {
    const entry = auditLog[i];
    const expectedSeq = i + 1;
    if (entry.seq !== expectedSeq) {
      return { valid: false, brokenAtSeq: entry.seq ?? expectedSeq, reason: `Sequence mismatch at index ${i}: expected ${expectedSeq}` };
    }
    if (entry.prevHash !== expectedPrevHash) {
      return { valid: false, brokenAtSeq: entry.seq, reason: `Previous hash mismatch at seq ${entry.seq}` };
    }
    const recomputed = computeEntryHash(entry);
    if (entry.hash !== recomputed) {
      return { valid: false, brokenAtSeq: entry.seq, reason: `Entry hash mismatch at seq ${entry.seq}` };
    }
    expectedPrevHash = entry.hash;
  }
  return {
    valid: true,
    count: auditLog.length,
    headHash: expectedPrevHash,
  };
}
