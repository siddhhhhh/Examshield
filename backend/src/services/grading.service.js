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
 * Auto-grade objective questions for an attempt (service function, can be called directly)
 * This is the core grading logic extracted from the controller
 */
export async function autoGradeAttemptService(attemptId) {
  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
    include: { answers: { include: { question: true } } },
  });
  
  if (!attempt) {
    throw new Error('Attempt not found');
  }
  
  if (!['submitted', 'auto_submitted'].includes(attempt.status)) {
    throw new Error('Attempt is not in a gradable state');
  }
  
  let totalAwarded = 0;
  let maxScore = 0;
  
  for (const ans of attempt.answers) {
    const q = ans.question;
    const pointsForQuestion = toNum(q.points);
    maxScore += pointsForQuestion;
    let isCorrect = null;
    let pointsAwarded = 0;
    
    // Handle both multiple_choice/true_false (backend) and mcq/true-false (frontend mapping)
    const isObjective = q.questionType === 'multiple_choice' || q.questionType === 'true_false';
    
    if (q.correctAnswer != null && isObjective) {
      const correct = q.correctAnswer;
      // Check answerData first (for numeric answers like MCQ), then answerText
      let given = null;
      if (ans.answerData != null) {
        given = typeof ans.answerData === 'object' ? ans.answerData.value : ans.answerData;
      } else if (ans.answerText != null) {
        // Try to parse answerText as number if it's a numeric string
        const parsed = Number(ans.answerText);
        given = !Number.isNaN(parsed) ? parsed : ans.answerText;
      }
      
      // Compare: handle both number and string comparisons
      const match = JSON.stringify(correct) === JSON.stringify(given) || 
                    String(correct) === String(given) ||
                    Number(correct) === Number(given);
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
