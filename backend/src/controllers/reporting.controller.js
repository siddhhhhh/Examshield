import prisma from '../db/connection.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const toNum = (v) => (v == null ? 0 : (typeof v === 'object' && v && typeof v.toNumber === 'function' ? v.toNumber() : Number(v) || 0));

const canAccessExam = (exam, userId, role) => role === 'admin' || exam.createdById === userId;

/** GET /api/v1/exams/:examId/statistics - Exam statistics */
export const getExamStatistics = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (!canAccessExam(exam, req.user.id, req.user.role)) throw new ApiError(403, 'Forbidden');

  const attempts = await prisma.examAttempt.findMany({
    where: { examId },
  });
  const completed = attempts.filter((a) => ['submitted', 'auto_submitted', 'graded'].includes(a.status));
  const scores = completed.map((a) => toNum(a.percentage)).filter((s) => s >= 0);
  const passScore = toNum(exam.passingScore);
  const passed = passScore > 0 ? scores.filter((s) => s >= passScore).length : 0;
  const passRate = completed.length > 0 && passScore > 0 ? (passed / completed.length) * 100 : null;
  const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
  const sorted = [...scores].sort((a, b) => a - b);
  const median = sorted.length
    ? sorted.length % 2
      ? sorted[Math.floor(sorted.length / 2)]
      : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
    : null;

  const syncFailures = await prisma.syncQueue.count({
    where: { attempt: { examId } }, status: 'failed',
  });
  const integrityFlags = await prisma.integrityViolation.count({
    where: { attempt: { examId } },
  });

  let stats = await prisma.examStatistics.findUnique({ where: { examId } });
  const payload = {
    totalAttempts: attempts.length,
    completedAttempts: completed.length,
    averageScore: avg,
    medianScore: median,
    passRate,
    syncFailures,
    integrityFlags,
  };
  if (!stats) {
    stats = await prisma.examStatistics.create({
      data: {
        examId,
        totalAttempts: payload.totalAttempts,
        completedAttempts: payload.completedAttempts,
        averageScore: payload.averageScore,
        medianScore: payload.medianScore,
        passRate: payload.passRate,
        syncFailures: payload.syncFailures,
        integrityFlags: payload.integrityFlags,
      },
    });
  } else {
    await prisma.examStatistics.update({
      where: { examId },
      data: payload,
    });
  }
  res.status(200).json(new ApiResponse(200, { ...payload, id: stats.id }, 'Success'));
});

/** GET /api/v1/exams/:examId/question-statistics - Per-question stats */
export const getQuestionStatistics = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (!canAccessExam(exam, req.user.id, req.user.role)) throw new ApiError(403, 'Forbidden');

  const examQuestions = await prisma.examQuestion.findMany({
    where: { examId },
    include: { question: true },
  });
  const questionIds = examQuestions.map((eq) => eq.questionId);
  const qStats = await prisma.questionStatistics.findMany({
    where: { questionId: { in: questionIds }, examId },
  });
  const byQuestion = {};
  for (const s of qStats) {
    byQuestion[s.questionId] = s;
  }
  const list = examQuestions.map((eq) => {
    const s = byQuestion[eq.questionId];
    return {
      questionId: eq.questionId,
      examId,
      orderIndex: eq.orderIndex,
      totalAttempts: s ? s.totalAttempts : 0,
      correctAttempts: s ? s.correctAttempts : 0,
      averageTimeSeconds: s?.averageTimeSeconds ?? null,
      difficultyIndex: s?.difficultyIndex ?? null,
      discriminationIndex: s?.discriminationIndex ?? null,
    };
  });
  res.status(200).json(new ApiResponse(200, list, 'Success'));
});

/** GET /api/v1/exams/:examId/scores - Student score list (admin/instructor) */
export const getExamScores = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (!canAccessExam(exam, req.user.id, req.user.role)) throw new ApiError(403, 'Forbidden');

  const attempts = await prisma.examAttempt.findMany({
    where: { examId },
    include: { student: { select: { id: true, firstName: true, lastName: true, email: true } } },
    orderBy: { createdAt: 'desc' },
  });
  const list = attempts.map((a) => ({
    attemptId: a.id,
    studentId: a.studentId,
    student: a.student,
    attemptNumber: a.attemptNumber,
    status: a.status,
    score: a.score,
    maxScore: a.maxScore,
    percentage: a.percentage,
    submittedAt: a.serverSubmitTime,
    createdAt: a.createdAt,
  }));
  res.status(200).json(new ApiResponse(200, list, 'Success'));
});
