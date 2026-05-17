import crypto from 'crypto';
import prisma from '../db/connection.js';
import { logger } from '../utils/logger.js';
import { generateExamSummary } from './examSummary.service.js';

function toNum(v) {
  if (v == null) return 0;
  if (typeof v === 'number' && !Number.isNaN(v)) return v;
  if (typeof v === 'object' && v && typeof v.toNumber === 'function') return v.toNumber();
  const n = Number(v);
  return Number.isNaN(n) ? 0 : n;
}

/**
 * Normalize correct/given to a comparable value for MCQ and true_false.
 * Frontend sends option index (0, 1, 2, ...). Backend may store number or letter "A"/"B" or boolean.
 * Returns normalized 0-based index or null.
 */
export function normalizeObjectiveAnswer(value, questionType) {
  if (value == null) return null;
  const v = typeof value === 'object' && value !== null && typeof value.toNumber === 'function'
    ? value.toNumber()
    : value;

  if (typeof v === 'number' && !Number.isNaN(v) && v >= 0) {
    return v;
  }
  if (typeof v === 'boolean') {
    return v ? 0 : 1;
  }
  if (typeof v === 'string') {
    const s = v.trim().toUpperCase();
    if (s.length === 1 && s >= 'A' && s <= 'Z') {
      return s.charCodeAt(0) - 65;
    }
    if (questionType === 'true_false') {
      if (/^true$/i.test(s)) return 0;
      if (/^false$/i.test(s)) return 1;
    }
    const parsed = Number(v);
    if (!Number.isNaN(parsed) && parsed >= 0) return parsed;
  }
  return null;
}

/**
 * Deterministic option shuffle (must match attempt.controller.js).
 * Returns shuffled array of option values. Seed = hash(attemptId + examId), then optSeed = hash(seed + questionId + "opts").
 */
export function shuffledOptionOrder(attemptId, examId, questionId, optionsArray) {
  if (!Array.isArray(optionsArray) || optionsArray.length === 0) return optionsArray;
  const seed = crypto.createHash('sha256').update(attemptId + examId).digest('hex');
  const optSeed = crypto.createHash('sha256').update(seed + questionId + 'opts').digest('hex');
  const withKey = optionsArray.map((o, i) => ({
    v: o,
    k: crypto.createHash('sha256').update(optSeed + String(i)).digest('hex'),
  }));
  withKey.sort((a, b) => (a.k < b.k ? -1 : 1));
  return withKey.map((x) => x.v);
}

/**
 * Auto-grade objective questions for an attempt (service function, can be called directly)
 * This is the core grading logic extracted from the controller
 */
export async function autoGradeAttemptService(attemptId) {
  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
    include: {
      exam: { select: { randomizeOptions: true } },
      answers: { include: { question: true } },
    },
  });
  
  if (!attempt) {
    throw new Error('Attempt not found');
  }
  
  if (!['submitted', 'auto_submitted'].includes(attempt.status)) {
    throw new Error('Attempt is not in a gradable state');
  }
  
  const randomizeOptions = attempt.exam?.randomizeOptions ?? false;
  let totalAwarded = 0;
  let maxScore = 0;
  
  for (const ans of attempt.answers) {
    const q = ans.question;
    const pointsForQuestion = toNum(q.points);
    maxScore += pointsForQuestion;
    let isCorrect = null;
    let pointsAwarded = 0;
    
    const isObjective = q.questionType === 'multiple_choice' || q.questionType === 'true_false';
    
    if (q.correctAnswer != null && isObjective) {
      const correct = q.correctAnswer;
      let given = null;
      if (ans.answerData != null) {
        given = typeof ans.answerData === 'object' ? ans.answerData.value : ans.answerData;
      } else if (ans.answerText != null) {
        const parsed = Number(ans.answerText);
        given = !Number.isNaN(parsed) ? parsed : ans.answerText;
      }

      const normCorrect = normalizeObjectiveAnswer(correct, q.questionType);
      let normGiven = normalizeObjectiveAnswer(given, q.questionType);

      let match = false;
      if (normCorrect != null && normGiven != null) {
        if (randomizeOptions && q.options) {
          const opts = Array.isArray(q.options) ? q.options : Object.values(q.options || {});
          if (opts.length > 0 && normCorrect >= 0 && normCorrect < opts.length) {
            const correctValue = opts[normCorrect];
            const shuffled = shuffledOptionOrder(attemptId, attempt.examId, q.id, opts);
            const expectedIndex = shuffled.indexOf(correctValue);
            match = expectedIndex >= 0 && normGiven === expectedIndex;
          } else {
            match = normCorrect === normGiven;
          }
        } else {
          match = normCorrect === normGiven;
        }
      }
      isCorrect = match;
      pointsAwarded = match ? pointsForQuestion : 0;
      
      await prisma.studentAnswer.update({
        where: { id: ans.id },
        data: { isCorrect, pointsAwarded },
      });
    }
    totalAwarded += toNum(ans.pointsAwarded) || pointsAwarded;
  }
  
  const percentage = maxScore > 0 ? (totalAwarded / maxScore) * 100 : 0;
  
  await prisma.examAttempt.update({
    where: { id: attemptId },
    data: {
      status: 'graded',
      score: totalAwarded,
      maxScore,
      percentage,
    },
  });
  
  logger.info('Attempt auto-graded', { attemptId, totalAwarded, maxScore });
  
  // Auto-generate exam summary after grading (async, don't wait)
  generateExamSummary(attempt.examId, attemptId).catch((err) => {
    logger.error('Failed to generate exam summary', { examId: attempt.examId, attemptId, error: err.message });
  });
  
  return { attemptId, score: totalAwarded, maxScore, percentage };
}
