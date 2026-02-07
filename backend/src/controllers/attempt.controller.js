import prisma from "../db/connection.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

/**
 * START EXAM ATTEMPT
 */
export const startAttempt = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const studentId = req.user.id;

  // Check if exam is active (Postgres function)
  const [result] = await prisma.$queryRaw`
    SELECT is_exam_active(${examId}::uuid, ${studentId}::uuid) AS active;
  `;

  if (!result.active) {
    throw new ApiError(403, "Exam is not active");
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
