import prisma from '../db/connection.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { generateExamSummary, getExamSummary } from '../services/examSummary.service.js';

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
      questionText: eq.question?.questionText ?? null,
      questionType: eq.question?.questionType ?? null,
      totalAttempts: s ? s.totalAttempts : 0,
      correctAttempts: s ? s.correctAttempts : 0,
      averageTimeSeconds: s?.averageTimeSeconds ?? null,
      difficultyIndex: s?.difficultyIndex ?? null,
      discriminationIndex: s?.discriminationIndex ?? null,
      calibratedAt: s?.calibratedAt ?? null,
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

/** GET /api/v1/exams/:examId/analytics - Comprehensive analytics for exam */
export const getExamAnalytics = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (!canAccessExam(exam, req.user.id, req.user.role)) throw new ApiError(403, 'Forbidden');

  const attempts = await prisma.examAttempt.findMany({
    where: { examId },
    include: {
      student: { select: { id: true, firstName: true, lastName: true, email: true } },
      auditLogs: true,
      syncQueue: true,
      connections: true,
      violations: true,
    },
  });

  const completed = attempts.filter((a) => ['submitted', 'auto_submitted', 'graded'].includes(a.status));
  const inProgress = attempts.filter((a) => a.status === 'in_progress');
  const notStarted = attempts.filter((a) => a.status === 'not_started');

  const scores = completed
    .map((a) => toNum(a.percentage))
    .filter((s) => s >= 0);
  
  const passScore = toNum(exam.passingScore);
  const passed = passScore > 0 ? scores.filter((s) => s >= passScore).length : 0;
  
  const analytics = {
    overview: {
      totalAttempts: attempts.length,
      completedAttempts: completed.length,
      inProgressAttempts: inProgress.length,
      notStartedAttempts: notStarted.length,
      completionRate: attempts.length > 0 ? (completed.length / attempts.length) * 100 : 0,
    },
    scores: {
      averageScore: scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : null,
      medianScore: scores.length > 0
        ? (() => {
            const sorted = [...scores].sort((a, b) => a - b);
            return sorted.length % 2 === 0
              ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
              : sorted[Math.floor(sorted.length / 2)];
          })()
        : null,
      minScore: scores.length > 0 ? Math.min(...scores) : null,
      maxScore: scores.length > 0 ? Math.max(...scores) : null,
      passRate: completed.length > 0 && passScore > 0 ? (passed / completed.length) * 100 : null,
      passingScore: passScore > 0 ? passScore : null,
    },
    systemReliability: {
      syncFailures: attempts.reduce((sum, a) => sum + (a.syncQueue?.filter((sq) => sq.status === 'failed').length || 0), 0),
      recoveryEvents: attempts.reduce((sum, a) => sum + (a.auditLogs?.filter((log) => ['session_resume', 'checkpoint_save'].includes(log.eventType)).length || 0), 0),
      integrityViolations: attempts.reduce((sum, a) => sum + (a.violations?.length || 0), 0),
      connectionIssues: attempts.reduce((sum, a) => sum + (a.connections?.filter((c) => c.eventType === 'disconnect' || c.eventType === 'reconnect').length || 0), 0),
      syncSuccessRate: attempts.length > 0
        ? ((attempts.length - attempts.reduce((sum, a) => sum + (a.syncQueue?.filter((sq) => sq.status === 'failed').length || 0), 0)) / attempts.length) * 100
        : 100,
    },
    studentPerformance: attempts.map((a) => ({
      attemptId: a.id,
      studentId: a.studentId,
      student: a.student,
      status: a.status,
      score: toNum(a.score),
      maxScore: toNum(a.maxScore),
      percentage: toNum(a.percentage),
      submittedAt: a.serverSubmitTime,
      hasViolations: (a.violations?.length || 0) > 0,
      violationCount: a.violations?.length || 0,
      syncFailureCount: a.syncQueue?.filter((sq) => sq.status === 'failed').length || 0,
    })),
  };

  res.status(200).json(new ApiResponse(200, analytics, 'Success'));
});

/** GET /api/v1/exams/:examId/summary - Get exam summary */
export const getExamSummaryEndpoint = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (!canAccessExam(exam, req.user.id, req.user.role)) throw new ApiError(403, 'Forbidden');

  try {
    const summary = await getExamSummary(examId);
    if (!summary) {
      throw new ApiError(404, 'Exam summary not found. Summary is generated after exam completion.');
    }
    res.status(200).json(new ApiResponse(200, summary, 'Success'));
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    // If it's a Prisma error (like table doesn't exist), return 404
    if (error.code === 'P2021' || error.message?.includes('does not exist')) {
      throw new ApiError(404, 'Exam summary not found. Please run database migrations first.');
    }
    throw error;
  }
});

/** POST /api/v1/exams/:examId/summary/generate - Manually generate exam summary */
export const generateExamSummaryEndpoint = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const { attemptId } = req.body;
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (!canAccessExam(exam, req.user.id, req.user.role)) throw new ApiError(403, 'Forbidden');

  // Use provided attemptId or find the most recent completed attempt
  let targetAttemptId = attemptId;
  if (!targetAttemptId) {
    const recentAttempt = await prisma.examAttempt.findFirst({
      where: {
        examId,
        status: { in: ['submitted', 'auto_submitted', 'graded'] },
      },
      orderBy: { serverSubmitTime: 'desc' },
    });
    if (!recentAttempt) {
      throw new ApiError(400, 'No completed attempts found for this exam');
    }
    targetAttemptId = recentAttempt.id;
  }

  const summary = await generateExamSummary(examId, targetAttemptId);
  res.status(200).json(new ApiResponse(200, summary, 'Summary generated successfully'));
});

/** GET /api/v1/exams/:examId/attempts - Get all attempts for an exam (for monitoring) */
export const getExamAttempts = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: { _count: { select: { questions: true } } },
  });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (!canAccessExam(exam, req.user.id, req.user.role)) throw new ApiError(403, 'Forbidden');

  const attempts = await prisma.examAttempt.findMany({
    where: { examId },
    include: {
      student: { select: { id: true, firstName: true, lastName: true, email: true } },
      _count: {
        select: {
          answers: true,
          violations: true,
          connections: true,
        },
      },
    },
    orderBy: { serverStartTime: 'desc' },
  });

  const attemptIds = attempts.map((a) => a.id);
  const distinctQuestionsByAttempt = new Map();
  if (attemptIds.length > 0) {
    const answerRows = await prisma.studentAnswer.findMany({
      where: { attemptId: { in: attemptIds } },
      select: { attemptId: true, questionId: true },
    });
    for (const row of answerRows) {
      if (!distinctQuestionsByAttempt.has(row.attemptId)) {
        distinctQuestionsByAttempt.set(row.attemptId, new Set());
      }
      distinctQuestionsByAttempt.get(row.attemptId).add(row.questionId);
    }
  }

  const totalExamQuestions = exam._count?.questions ?? 0;
  const list = attempts.map((a) => ({
    attemptId: a.id,
    studentId: a.studentId,
    student: a.student,
    attemptNumber: a.attemptNumber,
    status: a.status,
    serverStartTime: a.serverStartTime,
    serverSubmitTime: a.serverSubmitTime,
    lastCheckpointTime: a.lastCheckpointTime,
    score: toNum(a.score),
    maxScore: toNum(a.maxScore),
    percentage: toNum(a.percentage),
    questionsAnswered: distinctQuestionsByAttempt.get(a.id)?.size ?? 0,
    violationCount: a._count.violations,
    connectionIssues: a._count.connections,
    tamperDetected: a.tamperDetected,
  }));

  res.status(200).json(new ApiResponse(200, { attempts: list, totalExamQuestions }, 'Success'));
});
