import prisma from '../db/connection.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * GET /api/v1/dashboard/stats
 * Returns dashboard statistics for instructor/admin
 * - Active Exams: published exams currently in progress
 * - Upcoming Exams: published exams with startTime > now
 * - Integrity Alerts: unreviewed violations
 * - Total Exams: all exams created by user (or all for admin)
 */
export const getDashboardStats = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const role = req.user.role;
  const now = new Date();

  console.log("[DASHBOARD]", {
    tokenUserId: req.user.id,
    role: req.user.role,
  });
  

  // Get all exams (instructor gets their own, admin gets all)
  const whereClause = role === 'admin' ? {} : { createdById: userId };
  const exams = await prisma.exam.findMany({
    where: whereClause,
    include: {
      _count: {
        select: {
          attempts: true,
        },
      },
    },
  });

  console.log(
    "[DASHBOARD] Exams createdById list:",
    exams.map(e => e.createdById)
  );
  

  // Calculate active exams (published, startTime <= now <= endTime)
  const activeExams = exams.filter((e) => {
    if (!e.isPublished) return false;
    const start = new Date(e.startTime);
    const end = new Date(e.endTime);
    return start <= now && end >= now;
  });

  // Calculate upcoming exams (published, startTime > now)
  const upcomingExams = exams.filter((e) => {
    if (!e.isPublished) return false;
    const start = new Date(e.startTime);
    return start > now;
  });

  // Get all violations for instructor's exams (or all for admin)
  const examIds = exams.map((e) => e.id);
  const violations = await prisma.integrityViolation.findMany({
    where: {
      attempt: {
        examId: { in: examIds },
      },
    },
  });

  const integrityAlerts = violations.filter((v) => !v.reviewed).length;

  const stats = {
    activeExams: activeExams.length,
    upcomingExams: upcomingExams.length,
    integrityAlerts,
    totalExams: exams.length,
  };

  res.status(200).json(new ApiResponse(200, stats, 'Dashboard statistics retrieved successfully'));
});
