import prisma from "../db/connection.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

/**
 * List violations for an exam (admin/instructor). Route: GET /api/v1/exams/:examId/violations
 */
export const listViolationsForExam = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const user = req.user;
  const isAdmin = user.role === "admin" || user.role === "instructor";
  if (!isAdmin) {
    throw new ApiError(403, "Only admin or instructor can list exam violations");
  }

  const attempts = await prisma.examAttempt.findMany({
    where: { examId },
    select: { id: true },
  });
  const attemptIds = attempts.map((a) => a.id);
  const violations = await prisma.integrityViolation.findMany({
    where: { attemptId: { in: attemptIds } },
    include: { attempt: { select: { studentId: true, examId: true } } },
    orderBy: { createdAt: "desc" },
  });
  res.json(new ApiResponse(200, violations, "Violations"));
});

/**
 * Review a violation. PATCH /api/v1/violations/:id
 */
export const reviewViolation = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = req.user;
  const isAdmin = user.role === "admin" || user.role === "instructor";
  if (!isAdmin) {
    throw new ApiError(403, "Only admin or instructor can review violations");
  }

  const { reviewed, actionTaken, notes } = req.body ?? {};
  const violation = await prisma.integrityViolation.findUnique({
    where: { id },
  });
  if (!violation) {
    throw new ApiError(404, "Violation not found");
  }

  const updated = await prisma.integrityViolation.update({
    where: { id },
    data: {
      reviewed: reviewed ?? violation.reviewed,
      reviewedById: (reviewed === true) ? user.id : violation.reviewedById,
      reviewedAt: (reviewed === true) ? new Date() : violation.reviewedAt,
      actionTaken: actionTaken ?? violation.actionTaken,
      notes: notes ?? violation.notes,
    },
  });
  res.json(new ApiResponse(200, updated, "Violation updated"));
});
