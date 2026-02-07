import prisma from "../db/connection.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

/**
 * Same logic as DB is_exam_active: exam exists, published, in window (with grace + accommodation), under maxAttempts.
 * Returns { active, reason } so we can return a clear error when not active.
 */
async function isExamActive(prisma, examId, studentId) {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
  });
  if (!exam) return { active: false, reason: "Exam not found" };
  if (!exam.isPublished) return { active: false, reason: "Exam is not published. PATCH the exam with { \"isPublished\": true } (after attaching questions)." };

  const graceMs = (exam.gracePeriodMinutes ?? 0) * 60 * 1000;
  let effectiveEnd = new Date(exam.endTime.getTime() + graceMs);

  const accommodation = await prisma.accommodationRequest.findFirst({
    where: { examId, studentId, status: "approved" },
  });
  if (accommodation?.timeExtensionMinutes > 0) {
    effectiveEnd = new Date(
      effectiveEnd.getTime() + accommodation.timeExtensionMinutes * 60 * 1000
    );
  }

  const now = new Date();
  if (now < exam.startTime) {
    return { active: false, reason: `Exam opens at ${exam.startTime.toISOString()}. Current time is ${now.toISOString()}. Update exam startTime/endTime if needed.` };
  }
  if (now > effectiveEnd) {
    return { active: false, reason: `Exam closed at ${effectiveEnd.toISOString()} (endTime + grace + accommodation). Current time is ${now.toISOString()}. Update exam endTime for next time.` };
  }

  const completedCount = await prisma.examAttempt.count({
    where: {
      examId,
      studentId,
      status: { in: ["submitted", "auto_submitted", "graded"] },
    },
  });
  const maxAttempts = exam.maxAttempts ?? 1;
  if (completedCount >= maxAttempts) {
    return { active: false, reason: `Max attempts (${maxAttempts}) already used for this exam.` };
  }

  return { active: true };
}

/**
 * GET attempt by ID (owner student or instructor/admin for the exam)
 */
export const getAttempt = asyncHandler(async (req, res) => {
  const { attemptId } = req.params;
  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
    include: {
      exam: { select: { id: true, title: true, durationMinutes: true, startTime: true, endTime: true, createdById: true } },
      student: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  });
  if (!attempt) {
    throw new ApiError(404, "Attempt not found");
  }
  const isOwner = attempt.studentId === req.user.id;
  const isInstructor = ["admin", "instructor"].includes(req.user.role) && attempt.exam && attempt.exam.createdById === req.user.id;
  if (!isOwner && !(req.user.role === "admin") && !isInstructor) {
    throw new ApiError(403, "Forbidden");
  }
  res.status(200).json(new ApiResponse(200, attempt, "Success"));
});

/**
 * START EXAM ATTEMPT
 */
export const startAttempt = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const studentId = req.user.id;

  const { active, reason } = await isExamActive(prisma, examId, studentId);
  if (!active) {
    throw new ApiError(403, reason || "Exam is not active");
  }

  const existingAttempt = await prisma.examAttempt.findFirst({
    where: {
      examId,
      studentId,
      status: "in_progress",
    },
  });

  if (existingAttempt) {
    throw new ApiError(400, "Exam attempt already in progress");
  }

  const exam = await prisma.exam.findUnique({
    where: { id: examId },
  });

  if (!exam) {
    throw new ApiError(404, "Exam not found");
  }

  const attempt = await prisma.examAttempt.create({
    data: {
      examId,
      studentId,
      status: "in_progress",
      serverStartTime: req.serverTime,
      allocatedDurationMinutes: exam.durationMinutes,
    },
  });

  await prisma.auditLog.create({
    data: {
      attemptId: attempt.id,
      eventType: "session_start",
      eventData: { message: "Exam started" },
      logHash: "GENESIS",
    },
  });

  res.status(201).json(
    new ApiResponse(201, attempt, "Exam attempt started successfully")
  );
});

/**
 * SUBMIT EXAM ATTEMPT
 */
export const submitAttempt = asyncHandler(async (req, res) => {
  const { attemptId } = req.params;

  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
  });

  if (!attempt || attempt.status !== "in_progress") {
    throw new ApiError(400, "Invalid or inactive exam attempt");
  }

  await prisma.examAttempt.update({
    where: { id: attemptId },
    data: {
      status: "submitted",
      serverSubmitTime: req.serverTime,
    },
  });

  await prisma.auditLog.create({
    data: {
      attemptId,
      eventType: "submit",
      eventData: { message: "Exam submitted" },
      logHash: "SUBMIT_HASH",
    },
  });

  res.json(
    new ApiResponse(200, null, "Exam submitted successfully")
  );
});
