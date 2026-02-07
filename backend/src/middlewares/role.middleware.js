import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * Require one or more roles. Use after verifyJWT.
 * @param {string | string[]} roles - Single role or array of allowed roles (e.g. 'instructor' or ['instructor', 'admin'])
 */
export const requireRole = (roles) => {
  const allowed = Array.isArray(roles) ? roles : [roles];
  return asyncHandler((req, res, next) => {
    if (!req.user) {
      throw new ApiError(401, 'Authentication required');
    }
    const userRole = req.user.role;
    if (!userRole || !allowed.includes(userRole)) {
      throw new ApiError(403, 'Instructor or admin access required');
    }
    next();
  });
};

/** Shorthand: instructor or admin only. */
export const requireInstructorOrAdmin = requireRole(['instructor', 'admin']);
