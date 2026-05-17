import prisma from '../db/connection.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { logger } from '../utils/logger.js';
import { autoGradeAttemptService } from '../services/grading.service.js';
import { generateExamSummary } from '../services/examSummary.service.js';
import { gradeEssayAnswer } from '../services/gemini.service.js';

// Question types that go through AI / manual grading rather than auto-grading on correctAnswer match.
const AI_GRADABLE_TYPES = new Set(['essay', 'short_answer', 'code']);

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

// ---------- AI Essay Grading ----------

// Recompute attempt totals from latest-per-question answers. Used after any grading write.
async function recomputeAttemptTotals(attemptId) {
  const allAnswers = await prisma.studentAnswer.findMany({
    where: { attemptId },
    include: { question: { select: { points: true } } },
  });
  const byQuestion = new Map();
  for (const a of allAnswers) {
    const existing = byQuestion.get(a.questionId);
    if (!existing || isNewerAnswer(a, existing)) byQuestion.set(a.questionId, a);
  }
  let score = 0;
  let maxScore = 0;
  for (const a of byQuestion.values()) {
    score += toNum(a.pointsAwarded);
    maxScore += toNum(a.question?.points ?? 1);
  }
  const percentage = maxScore > 0 ? (score / maxScore) * 100 : 0;
  await prisma.examAttempt.update({
    where: { id: attemptId },
    data: { score, maxScore, percentage, status: 'graded' },
  });
  return { score, maxScore, percentage };
}

// Authorize: only the exam creator or an admin may grade.
function assertCanGrade(user, exam) {
  if (user.role === 'admin') return;
  if (exam.createdById === user.id) return;
  throw new ApiError(403, 'Forbidden');
}

/** POST /api/v1/grading/answers/:answerId/ai-grade - Generate an AI grade suggestion for one answer. */
export const aiGradeAnswer = asyncHandler(async (req, res) => {
  const { answerId } = req.params;
  const requestId = req.id || req.headers['x-request-id'];

  const answer = await prisma.studentAnswer.findUnique({
    where: { id: answerId },
    include: {
      question: true,
      attempt: { include: { exam: { select: { id: true, createdById: true } } } },
    },
  });
  if (!answer) throw new ApiError(404, 'Answer not found');
  assertCanGrade(req.user, answer.attempt.exam);

  if (!AI_GRADABLE_TYPES.has(answer.question.questionType)) {
    throw new ApiError(400, `AI grading not supported for questionType=${answer.question.questionType}`);
  }
  const studentText = answer.answerText ?? (answer.answerData != null ? JSON.stringify(answer.answerData) : '');
  const maxPoints = toNum(answer.question.points ?? 1);

  let suggestion;
  try {
    suggestion = await gradeEssayAnswer({
      questionText: answer.question.questionText,
      rubric: answer.question.rubric,
      studentAnswer: studentText,
      maxPoints,
      sampleAnswer: typeof answer.question.correctAnswer === 'string'
        ? answer.question.correctAnswer
        : (answer.question.correctAnswer?.value || answer.question.correctAnswer?.sampleAnswer || null),
    });
  } catch (err) {
    if (err.code === 'GEMINI_NOT_CONFIGURED') {
      throw new ApiError(503, 'AI grading is not configured. Set GEMINI_API_KEY.');
    }
    logger.error('AI grading failed', { requestId, answerId, error: err.message });
    throw new ApiError(502, 'AI grading failed', err.message);
  }

  const record = await prisma.aIGradeSuggestion.create({
    data: {
      answerId,
      model: suggestion.model,
      suggestedPoints: suggestion.suggestedPoints,
      maxPoints: suggestion.maxPoints,
      suggestedFeedback: suggestion.suggestedFeedback,
      perCriterionScores: suggestion.perCriterionScores,
      confidence: suggestion.confidence,
      rawResponse: { text: suggestion.rawResponse },
    },
  });

  logger.info('AI grade generated', { requestId, answerId, suggestionId: record.id, confidence: suggestion.confidence });
  res.status(200).json(new ApiResponse(200, record, 'AI grade generated'));
});

/** POST /api/v1/grading/attempts/:attemptId/ai-grade - Bulk-generate AI grades for all gradable answers in an attempt. */
export const aiGradeAttempt = asyncHandler(async (req, res) => {
  const { attemptId } = req.params;
  const requestId = req.id || req.headers['x-request-id'];

  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
    include: { exam: { select: { id: true, createdById: true } } },
  });
  if (!attempt) throw new ApiError(404, 'Attempt not found');
  assertCanGrade(req.user, attempt.exam);

  const answers = await prisma.studentAnswer.findMany({
    where: { attemptId },
    include: { question: true },
  });
  // Latest version per question, only AI-gradable types.
  const byQuestion = new Map();
  for (const a of answers) {
    if (!AI_GRADABLE_TYPES.has(a.question.questionType)) continue;
    const existing = byQuestion.get(a.questionId);
    if (!existing || isNewerAnswer(a, existing)) byQuestion.set(a.questionId, a);
  }

  const results = [];
  for (const a of byQuestion.values()) {
    const studentText = a.answerText ?? (a.answerData != null ? JSON.stringify(a.answerData) : '');
    const maxPoints = toNum(a.question.points ?? 1);
    try {
      const suggestion = await gradeEssayAnswer({
        questionText: a.question.questionText,
        rubric: a.question.rubric,
        studentAnswer: studentText,
        maxPoints,
      });
      const record = await prisma.aIGradeSuggestion.create({
        data: {
          answerId: a.id,
          model: suggestion.model,
          suggestedPoints: suggestion.suggestedPoints,
          maxPoints: suggestion.maxPoints,
          suggestedFeedback: suggestion.suggestedFeedback,
          perCriterionScores: suggestion.perCriterionScores,
          confidence: suggestion.confidence,
          rawResponse: { text: suggestion.rawResponse },
        },
      });
      results.push({ answerId: a.id, suggestionId: record.id, status: 'ok', confidence: suggestion.confidence });
    } catch (err) {
      if (err.code === 'GEMINI_NOT_CONFIGURED') {
        throw new ApiError(503, 'AI grading is not configured. Set GEMINI_API_KEY.');
      }
      logger.error('AI grading failed (bulk)', { requestId, answerId: a.id, error: err.message });
      await prisma.aIGradeSuggestion.create({
        data: {
          answerId: a.id,
          model: 'unknown',
          suggestedPoints: 0,
          maxPoints,
          suggestedFeedback: '',
          perCriterionScores: [],
          errorMessage: err.message?.slice(0, 500) || 'unknown error',
        },
      }).catch(() => {});
      results.push({ answerId: a.id, status: 'error', error: err.message });
    }
  }

  res.status(200).json(new ApiResponse(200, { attemptId, results }, 'AI bulk grading complete'));
});

/** POST /api/v1/grading/ai-suggestions/:suggestionId/accept - Accept (optionally edit) an AI grade. */
export const acceptAIGrade = asyncHandler(async (req, res) => {
  const { suggestionId } = req.params;
  const { pointsAwarded, feedback } = req.body; // both optional overrides
  const requestId = req.id || req.headers['x-request-id'];

  const suggestion = await prisma.aIGradeSuggestion.findUnique({
    where: { id: suggestionId },
    include: {
      answer: {
        include: {
          question: { select: { points: true, questionType: true } },
          attempt: { include: { exam: { select: { id: true, createdById: true } } } },
        },
      },
    },
  });
  if (!suggestion) throw new ApiError(404, 'AI grade suggestion not found');
  assertCanGrade(req.user, suggestion.answer.attempt.exam);

  const maxPoints = toNum(suggestion.answer.question.points ?? 1);
  const rawPoints = pointsAwarded === undefined ? toNum(suggestion.suggestedPoints) : Number(pointsAwarded);
  if (!Number.isFinite(rawPoints) || rawPoints < 0) {
    throw new ApiError(400, 'pointsAwarded must be a non-negative number');
  }
  const finalPoints = Math.min(maxPoints, rawPoints);
  const finalFeedback = feedback === undefined ? suggestion.suggestedFeedback : (feedback == null ? null : String(feedback));

  await prisma.$transaction([
    prisma.studentAnswer.update({
      where: { id: suggestion.answerId },
      data: { pointsAwarded: finalPoints, feedback: finalFeedback, isCorrect: finalPoints >= maxPoints },
    }),
    prisma.aIGradeSuggestion.update({
      where: { id: suggestionId },
      data: { acceptedById: req.user.id, acceptedAt: new Date() },
    }),
  ]);

  const totals = await recomputeAttemptTotals(suggestion.answer.attemptId);
  logger.info('AI grade accepted', { requestId, suggestionId, answerId: suggestion.answerId, userId: req.user.id });
  res.status(200).json(new ApiResponse(200, { ...totals, suggestionId, answerId: suggestion.answerId }, 'Accepted'));
});

/** GET /api/v1/grading/answers/:answerId/ai-suggestions - List AI suggestions for an answer (latest first). */
export const listAIGradeSuggestions = asyncHandler(async (req, res) => {
  const { answerId } = req.params;
  const answer = await prisma.studentAnswer.findUnique({
    where: { id: answerId },
    include: { attempt: { include: { exam: { select: { id: true, createdById: true } } } } },
  });
  if (!answer) throw new ApiError(404, 'Answer not found');
  assertCanGrade(req.user, answer.attempt.exam);

  const suggestions = await prisma.aIGradeSuggestion.findMany({
    where: { answerId },
    orderBy: { createdAt: 'desc' },
  });
  res.status(200).json(new ApiResponse(200, suggestions, 'OK'));
});
