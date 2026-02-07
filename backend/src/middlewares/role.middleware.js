import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * Require one of the given roles. Use after verifyJWT so req.user is set.
 * @param {string|string[]} roles - Single role or array of roles (e.g. 'admin' or ['admin', 'instructor'])
 */
export const requireRole = (roles) => {
  const allowed = Array.isArray(roles) ? roles : [roles];
  return asyncHandler((req, res, next) => {
    if (!req.user) {
      throw new ApiError(401, 'Unauthorized');
    }
    if (!allowed.includes(req.user.role)) {
      throw new ApiError(
        403,
        `Forbidden: this route requires one of [${allowed.join(', ')}]. Your role is "${req.user.role || 'unknown'}".`
      );
    }
    next();
  });
};

/** Alias for requireRole with array. */
export const requireRoles = (roles) => requireRole(roles);

// Backwards-compatible middleware: require instructor OR admin
export const requireInstructorOrAdmin = requireRole(['instructor', 'admin']);