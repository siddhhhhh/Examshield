import prisma from '../db/connection.js';
import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const ADMIN_ROLES = ['admin', 'instructor'];

/**
 * Load attempt by attemptId (from req.params) and ensure current user is owner or admin/instructor.
 * Sets req.attempt for downstream handlers.
 */
export const attemptOwnership = asyncHandler(async (req, res, next) => {
  const attemptId = req.params.attemptId;
  if (!attemptId) {
    throw new ApiError(400, 'attemptId is required');
  }

  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
    include: { exam: true },
  });

  if (!attempt) {
    throw new ApiError(404, 'Exam attempt not found');
  }

  const isOwner = attempt.studentId === req.user.id;
  const isAdmin = req.user.role && ADMIN_ROLES.includes(req.user.role);

  if (!isOwner && !isAdmin) {
    throw new ApiError(403, 'You do not have access to this attempt');
  }

  req.attempt = attempt;
  next();
});
