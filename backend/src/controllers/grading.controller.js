import prisma from '../db/connection.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { logger } from '../utils/logger.js';
import { autoGradeAttemptService } from '../services/grading.service.js';
import { generateExamSummary } from '../services/examSummary.service.js';

function toNum(v) {
  if (v == null) return 0;
  if (typeof v === 'number' && !Number.isNaN(v)) return v;
  if (typeof v === 'object' && v && typeof v.toNumber === 'function') return v.toNumber();
  const n = Number(v);
  return Number.isNaN(n) ? 0 : n;
}

function isNewerAnswer(current, existing) {
  const curVer = current.version ?? 0;
  const exVer = existing.version ?? 0;
  if (curVer !== exVer) return curVer > exVer;
  const curTime = current.syncedAtServer ? new Date(current.syncedAtServer).getTime() : 0;
  const exTime = existing.syncedAtServer ? new Date(existing.syncedAtServer).getTime() : 0;
  return curTime > exTime;
}

/** Auto-grade objective questions for an attempt (call after submit or from job) */
export const autoGradeAttempt = asyncHandler(async (req, res) => {
  const { attemptId } = req.params;
  const requestId = req.id || req.headers['x-request-id'];
  
  try {
    const result = await autoGradeAttemptService(attemptId);
    res.status(200).json(new ApiResponse(200, result, 'Graded'));
  } catch (error) {
    if (error.message === 'Attempt not found') {
      throw new ApiError(404, 'Attempt not found');
    }
    if (error.message === 'Attempt is not in a gradable state') {
      throw new ApiError(400, 'Attempt is not in a gradable state');
    }
    throw error;
  }
});

/** PATCH /api/v1/answers/:id - Manual grading (pointsAwarded, feedback, isCorrect) */
export const manualGradeAnswer = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { pointsAwarded, feedback, isCorrect } = req.body;
  const answer = await prisma.studentAnswer.findUnique({
    where: { id },
    include: { attempt: { include: { exam: true } }, question: true },
  });
  if (!answer) throw new ApiError(404, 'Answer not found');
  const exam = answer.attempt.exam;
  if (exam.createdById !== req.user.id && req.user.role !== 'admin') {
    throw new ApiError(403, 'Forbidden');
  }
  const data = {};
  if (pointsAwarded !== undefined) data.pointsAwarded = Number(pointsAwarded);
  if (feedback !== undefined) data.feedback = feedback == null ? null : String(feedback);
  if (typeof isCorrect === 'boolean') data.isCorrect = isCorrect;
  await prisma.studentAnswer.update({
    where: { id },
    data,
  });
  const attemptId = answer.attemptId;
  const allAnswers = await prisma.studentAnswer.findMany({
    where: { attemptId },
    include: { question: { select: { points: true } } },
  });
  // One row per question (latest by version) so we don't double-count essay saves
  const byQuestion = new Map();
  for (const a of allAnswers) {
    const existing = byQuestion.get(a.questionId);
    if (!existing || isNewerAnswer(a, existing)) {
      byQuestion.set(a.questionId, a);
    }
  }
  let score = 0;
  let maxScore = 0;
  for (const a of byQuestion.values()) {
    const p = toNum(a.pointsAwarded);
    const m = toNum(a.question?.points ?? 1);
    score += p;
    maxScore += m;
  }
  const percentage = maxScore > 0 ? (score / maxScore) * 100 : 0;
  await prisma.examAttempt.update({
    where: { id: attemptId },
    data: { score, maxScore, percentage, status: 'graded' },
  });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Answer manually graded', { requestId, userId: req.user.id, answerId: id });
  
  // Auto-generate exam summary after manual grading (async, don't wait)
  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
    select: { examId: true },
  });
  if (attempt) {
    generateExamSummary(attempt.examId, attemptId).catch((err) => {
      logger.error('Failed to generate exam summary', { requestId, examId: attempt.examId, attemptId, error: err.message });
    });
  }
  
  res.status(200).json(new ApiResponse(200, { score, maxScore, percentage }, 'Updated'));
});

/** GET /api/v1/attempts/:attemptId/result - Get attempt result (owner or instructor after graded) */
export const getAttemptResult = asyncHandler(async (req, res) => {
  const { attemptId } = req.params;
  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
    include: {
      exam: { select: { id: true, title: true, createdById: true } },
      student: { select: { id: true, firstName: true, lastName: true, email: true } },
      answers: {
        include: { question: { select: { id: true, questionText: true, questionType: true, points: true } } },
      },
    },
  });
  if (!attempt) throw new ApiError(404, 'Attempt not found');
  const isOwner = attempt.studentId === req.user.id;
  const isInstructor = ['admin', 'instructor'].includes(req.user.role) && attempt.exam.createdById === req.user.id;
  if (!isOwner && !(req.user.role === 'admin') && !isInstructor) {
    throw new ApiError(403, 'Forbidden');
  }
  if (!['graded', 'submitted', 'auto_submitted'].includes(attempt.status)) {
    throw new ApiError(400, 'Result not available yet');
  }
  // One row per question: keep latest answer by version (essay/short_answer get multiple saves)
  const byQuestion = new Map();
  for (const a of attempt.answers) {
    const existing = byQuestion.get(a.questionId);
    if (!existing || isNewerAnswer(a, existing)) {
      byQuestion.set(a.questionId, a);
    }
  }
  const answers = Array.from(byQuestion.values()).map((a) => ({
    id: a.id,
    questionId: a.questionId,
    questionText: a.question?.questionText,
    questionType: a.question?.questionType,
    points: a.question?.points,
    answerText: a.answerText,
    answerData: a.answerData,
    isCorrect: a.isCorrect,
    pointsAwarded: a.pointsAwarded,
    feedback: a.feedback,
  }));
  res.status(200).json(
    new ApiResponse(200, {
      id: attempt.id,
      examId: attempt.examId,
      exam: attempt.exam,
      studentId: attempt.studentId,
      student: attempt.student,
      status: attempt.status,
      score: attempt.score,
      maxScore: attempt.maxScore,
      percentage: attempt.percentage,
      serverSubmitTime: attempt.serverSubmitTime,
      answers,
    }, 'Success')
  );
});
