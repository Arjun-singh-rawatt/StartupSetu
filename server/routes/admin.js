import express from 'express';
import { getConfig } from '../config.js';
import { getStore, mutate } from '../store/store.js';
import { requireRole } from '../middleware/requireRole.js';
import { AppError } from '../middleware/errors.js';

const PORTAL_ROLES = ['officer', 'startup', 'evaluator', 'validator'];
const ROLE_LABELS = {
  officer: 'Government Officer',
  startup: 'Startup',
  evaluator: 'Technical Evaluator',
  validator: 'Independent Validator',
};

function slug(value) {
  return String(value || 'demo-user').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');
}

export function getManagedDemoUsers(store) {
  const personas = [
    ...(store.departments || []).map((item) => ({ id: `officer:${item.id}`, personaId: item.id, name: item.officerName, organization: item.shortName, role: 'officer' })),
    ...(store.startups || []).map((item) => ({ id: `startup:${item.id}`, personaId: item.id, name: item.name, organization: item.name, role: 'startup' })),
    { id: 'evaluator:eval-1', personaId: 'eval-1', name: 'Dr. Vikram Menon', organization: 'Technical Panel', role: 'evaluator' },
    { id: 'validator:val-1', personaId: 'val-1', name: 'Meera Iyer', organization: 'Independent IV&V', role: 'validator' },
  ];
  const states = store.adminUserState || {};
  return personas.map((persona) => {
    const state = states[persona.id] || {};
    return {
      ...persona,
      email: `${slug(persona.name)}@demo.startupsetu.local`,
      role: state.role || persona.role,
      sourceRole: persona.role,
      status: state.active === false ? 'Inactive' : 'Active',
      simulated: true,
    };
  });
}

function permissionMatrix() {
  const permissions = [
    ['Create and publish challenges', ['officer']],
    ['Submit applications and manage startup profile', ['startup']],
    ['Evaluate eligible proposals', ['evaluator']],
    ['Submit pilot evidence and KPI readings', ['startup']],
    ['Validate milestone evidence', ['validator']],
    ['Release validated milestone payments', ['officer']],
    ['Make pilot scale decisions', ['officer']],
    ['Read lifecycle audit trail', ['officer', 'validator']],
    ['Manage simulated demo users', ['admin']],
    ['Inspect administrative audit history', ['admin']],
  ];
  return permissions.map(([permission, roles]) => ({
    permission,
    roles: Object.fromEntries([...PORTAL_ROLES, 'admin'].map((role) => [role, roles.includes(role)])),
  }));
}

export function createAdminRouter() {
  const router = express.Router();
  router.use(requireRole('admin'));

  router.get('/summary', async (_req, res, next) => {
    try {
      const store = await getStore();
      const users = getManagedDemoUsers(store);
      const byRole = Object.fromEntries([...PORTAL_ROLES, 'admin'].map((role) => [role, users.filter((user) => user.role === role).length]));
      res.json({
        totalUsers: users.length,
        activeUsers: users.filter((user) => user.status === 'Active').length,
        inactiveUsers: users.filter((user) => user.status === 'Inactive').length,
        usersByRole: byRole,
        pendingVerification: null,
        simulated: true,
      });
    } catch (err) { next(err); }
  });

  router.get('/users', async (req, res, next) => {
    try {
      const store = await getStore();
      const query = String(req.query.q || '').trim().toLowerCase();
      const role = String(req.query.role || '');
      const status = String(req.query.status || '');
      const users = getManagedDemoUsers(store).filter((user) => {
        const matchesQuery = !query || [user.name, user.email, user.organization, user.personaId].some((value) => value.toLowerCase().includes(query));
        return matchesQuery && (!role || user.role === role) && (!status || user.status === status);
      });
      res.json({ users, simulated: true });
    } catch (err) { next(err); }
  });

  router.patch('/users/:id', async (req, res, next) => {
    try {
      const userId = String(req.params.id || '');
      const body = req.body || {};
      const keys = Object.keys(body);
      if (!keys.length || keys.some((key) => !['active', 'role'].includes(key))) {
        throw new AppError(400, 'INVALID_USER_UPDATE', 'Only account status and predefined portal role can be changed.');
      }
      if (Object.hasOwn(body, 'active') && typeof body.active !== 'boolean') {
        throw new AppError(400, 'INVALID_ACCOUNT_STATUS', 'active must be true or false.');
      }
      if (Object.hasOwn(body, 'role') && !PORTAL_ROLES.includes(body.role)) {
        throw new AppError(400, 'INVALID_ASSIGNED_ROLE', 'Admin cannot be assigned through user management.');
      }

      const store = await getStore();
      const user = getManagedDemoUsers(store).find((item) => item.id === userId);
      if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'Simulated demo user was not found.');
      const { result } = await mutate((draft) => {
        draft.adminUserState ||= {};
        const state = draft.adminUserState[userId] || {};
        if (Object.hasOwn(body, 'active')) state.active = body.active;
        if (Object.hasOwn(body, 'role')) state.role = body.role;
        state.updatedAt = new Date().toISOString();
        draft.adminUserState[userId] = state;
        return state;
      }, {
        actorRole: 'admin',
        actorId: req.actor.personaId,
        action: 'ADMIN_DEMO_USER_UPDATED',
        entityType: 'demoUser',
        entityId: userId,
        details: { name: user.name, changes: body },
      });
      res.json({ user: { ...user, role: result.role || user.role, status: result.active === false ? 'Inactive' : 'Active', updatedAt: result.updatedAt }, simulated: true });
    } catch (err) { next(err); }
  });

  router.get('/permissions', (_req, res) => {
    res.json({ roles: [...PORTAL_ROLES, 'admin'], permissions: permissionMatrix(), simulated: true });
  });

  router.get('/audit', async (_req, res, next) => {
    try {
      const store = await getStore();
      const entries = (store.auditLog || []).slice().reverse().slice(0, 100);
      res.json({ entries, total: (store.auditLog || []).length, simulated: true });
    } catch (err) { next(err); }
  });

  router.get('/settings', (_req, res) => {
    const config = getConfig();
    res.json({
      demoMode: config.demoMode,
      aiMode: config.aiMode,
      persistence: 'Local JSON files',
      maxEvidenceUploadBytes: config.uploadMaxBytes,
      adminAccessConfigured: Boolean(config.adminDemoCode),
      simulated: true,
    });
  });

  return router;
}
