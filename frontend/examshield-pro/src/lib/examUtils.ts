/**
 * Exam utilities for deterministic question delivery, auto-grading,
 * and integrity hash generation.
 */

import type { Question } from "@/data/mockData";

/**
 * Deterministic shuffle using a string seed (LCG-based PRNG).
 * Same seed always produces same question order — ensures:
 * - Fairness: difficulty distribution constant across all students
 * - Refresh recovery: same student gets same order after page reload
 */
export function seededShuffle<T>(arr: T[], seed: string): T[] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }

  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > 0; i--) {
    hash = (hash * 1103515245 + 12345) & 0x7fffffff;
    const j = hash % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Auto-grade objective questions (MCQ, true-false).
 * Essays and "others" types are flagged for manual instructor review.
 *
 * Returns:
 * - autoScore: points from auto-gradable questions
 * - totalPoints: sum of all question points
 * - hasManualQuestions: true if any essay/others need instructor grading
 */
export function autoGradeAttempt(
  questions: Pick<Question, "id" | "type" | "correctAnswer" | "points">[],
  answers: Record<string, string | number>
): { autoScore: number; totalPoints: number; hasManualQuestions: boolean } {
  let autoScore = 0;
  let totalPoints = 0;
  let hasManualQuestions = false;

  questions.forEach((q) => {
    totalPoints += q.points;
    const ans = answers[q.id];

    if (q.type === "mcq" || q.type === "true-false") {
      if (ans !== undefined && ans === q.correctAnswer) {
        autoScore += q.points;
      }
    } else {
      // Essay, others — require manual grading
      hasManualQuestions = true;
    }
  });

  return { autoScore, totalPoints, hasManualQuestions };
}

/**
 * Generate a deterministic hash-like string for audit event integrity chains.
 * Combines input content with timestamp for uniqueness.
 */
export function generateEventHash(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    const char = input.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return `0x${Math.abs(hash).toString(16).padStart(8, "0")}${Date.now().toString(16).slice(-8)}...`;
}
