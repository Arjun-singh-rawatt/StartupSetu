import { AppError } from './errors.js';

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.actor || !allowedRoles.includes(req.actor.role)) {
      return next(
        new AppError(
          403,
          'FORBIDDEN',
          `Role '${req.actor?.role || 'unknown'}' is not permitted for this action`
        )
      );
    }
    return next();
  };
}
