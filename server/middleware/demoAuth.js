import crypto from 'node:crypto';
import { getConfig } from '../config.js';
import { getStore } from '../store/store.js';
import { AppError } from './errors.js';

export const PORTAL_ROLES = ['officer', 'startup', 'evaluator', 'validator'];
export const VALID_ROLES = [...PORTAL_ROLES, 'admin'];

export function signDemoToken({ role, personaId }) {
  const { sessionSecret } = getConfig();
  const payload = Buffer.from(
    JSON.stringify({ role, personaId, iat: Date.now() }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', sessionSecret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyDemoToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return null;
  }
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const { sessionSecret } = getConfig();
  const expectedSig = crypto
    .createHmac('sha256', sessionSecret)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!VALID_ROLES.includes(parsed.role) || !parsed.personaId) {
      return null;
    }
    return { role: parsed.role, personaId: parsed.personaId };
  } catch {
    return null;
  }
}

export async function demoAuth(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const token = bearer || req.headers['x-demo-token'] || '';
  const actor = verifyDemoToken(token);
  if (!actor) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Valid demo session token required'));
  }
  try {
    if (actor.role !== 'admin') {
      const store = await getStore();
      if (store.adminUserState?.[`${actor.role}:${actor.personaId}`]?.active === false) {
        return next(new AppError(403, 'ACCOUNT_INACTIVE', 'This simulated demo account is inactive. Ask an administrator to reactivate it.'));
      }
    }
    req.actor = actor;
    return next();
  } catch (err) {
    return next(err);
  }
}
