// Calibrate per-item IRT parameters (a, b) from observed student responses.
//
// Pragmatic two-step procedure (much simpler than full JMLE; works well at moderate N):
//   1. For each item, b_i = probit(1 - p_i), where p_i = proportion of correct responses.
//      (i.e. the standard-normal quantile that puts the average student at a 50% chance
//      of getting this item correct — assuming theta ~ N(0,1).)
//   2. For each item, a_i ≈ slope of regressing item score on total score (point-biserial
//      proxy). High discrimination = correct-answer rate climbs steeply with ability.
//
// This is NOT full Marginal MLE. It's a defensible "fit-on-the-margins" calibration that
// produces stable (a, b) values for moderate sample sizes and matches the canonical IRT
// interpretation. The CAT runtime uses these to pick items; instructors can review the
// resulting Item Characteristic Curves on the analytics page.
//
// Writes `difficultyIndex = b`, `discriminationIndex = a`, `calibratedAt = now` to
// QuestionStatistics (one row per (questionId, examId)).

import prisma from '../db/connection.js';
import { mean, probit, pearson } from '../utils/stats.js';

/**
 * Pick the canonical answer for an attempt × question: latest version, treat null as 0.
 * Returns map: questionId -> { isCorrect: 0|1 } per student per question.
 */
function latestPerQuestion(answers) {
  const map = new Map();
  for (const a of answers) {
    const existing = map.get(a.questionId);
    if (!existing) map.set(a.questionId, a);
    else if ((a.version ?? 0) > (existing.version ?? 0)) map.set(a.questionId, a);
  }
  return map;
}

/**
 * Calibrate one exam: fit (a, b) for every question that has enough responses, and write
 * to QuestionStatistics.
 *
 * @param {string} examId
 * @param {object} [opts]
 * @param {number} [opts.minResponses=10] - skip items with fewer responses
 * @returns {Promise<{ examId: string, calibrated: number, skipped: number, items: Array }>}
 */
export async function calibrateExam(examId, opts = {}) {
  const { minResponses = 10 } = opts;

  // Pull all completed attempts + their (latest) answers + question.points for max-points logic.
  const attempts = await prisma.examAttempt.findMany({
    where: {
      examId,
      status: { in: ['submitted', 'auto_submitted', 'graded'] },
    },
    include: {
      answers: {
        select: {
          id: true, questionId: true, version: true,
          isCorrect: true, pointsAwarded: true,
        },
      },
    },
  });
  if (attempts.length === 0) {
    return { examId, calibrated: 0, skipped: 0, items: [] };
  }

  // Score per attempt: latest-per-question; isCorrect>0 ? 1 : 0.
  // We use pointsAwarded as a fallback for cases where isCorrect is null but the answer
  // received non-zero points (e.g. partial credit on essays). For the binary calibration
  // we threshold at half the question's max — simpler than carrying continuous scores.
  const examQuestions = await prisma.examQuestion.findMany({
    where: { examId },
    include: { question: { select: { id: true, points: true } } },
  });
  const maxPointsByQ = new Map(examQuestions.map((eq) => [eq.questionId, Number(eq.question.points ?? 1)]));

  /** @type {Map<string, Array<0|1>>} questionId -> per-attempt binary score */
  const responsesByQ = new Map();
  /** @type {Array<number>} total binary score per attempt (matches order of `studentScores`) */
  const totalScores = [];
  /** @type {Array<Map<string, 0|1>>} per-attempt question→score map (for total-score correlation) */
  const perAttempt = [];

  for (const attempt of attempts) {
    const latest = latestPerQuestion(attempt.answers);
    const m = new Map();
    let total = 0;
    for (const [qid, ans] of latest) {
      let score;
      if (typeof ans.isCorrect === 'boolean') {
        score = ans.isCorrect ? 1 : 0;
      } else if (ans.pointsAwarded != null) {
        const half = (maxPointsByQ.get(qid) ?? 1) / 2;
        score = Number(ans.pointsAwarded) >= half ? 1 : 0;
      } else {
        score = 0;
      }
      m.set(qid, score);
      total += score;
      if (!responsesByQ.has(qid)) responsesByQ.set(qid, []);
      responsesByQ.get(qid).push(score);
    }
    totalScores.push(total);
    perAttempt.push(m);
  }

  // For each question with enough responses, compute (a, b) and persist.
  const now = new Date();
  const writes = [];
  const calibratedItems = [];
  let skipped = 0;

  for (const [questionId, scores] of responsesByQ) {
    if (scores.length < minResponses) { skipped++; continue; }

    const p = mean(scores);

    // Difficulty b: probit of (1 - p). Population assumed ~N(0,1). Easy items (p close to 1)
    // get negative b; hard items (p close to 0) get positive b.
    const b = probit(1 - p);

    // Discrimination a: correlation between this item's score and *rest score* (total minus
    // this item's contribution) — using rest-score avoids the spurious self-correlation
    // that a raw point-biserial would have.
    const xs = []; const ys = [];
    for (let i = 0; i < perAttempt.length; i++) {
      const x = perAttempt[i].get(questionId);
      if (x === undefined) continue;
      xs.push(x);
      ys.push(totalScores[i] - x);
    }
    let a = pearson(xs, ys);
    if (!Number.isFinite(a) || a <= 0) a = 0.3; // floor: barely-discriminating items still get a useful nonzero value
    // Map correlation r → discrimination a via the standard r → r/sqrt(1 - r^2) (Pearson to a-on-logit).
    // Floor at 0.3, cap at 2.5 to keep numerics tame.
    const aMapped = Math.min(2.5, Math.max(0.3, Math.abs(a) / Math.sqrt(Math.max(1e-6, 1 - a * a))));

    const correctAttempts = scores.reduce((s, x) => s + x, 0);
    writes.push(
      prisma.questionStatistics.upsert({
        where: { questionId_examId: { questionId, examId } },
        create: {
          questionId,
          examId,
          totalAttempts: scores.length,
          correctAttempts,
          difficultyIndex: b,
          discriminationIndex: aMapped,
          calibratedAt: now,
        },
        update: {
          totalAttempts: scores.length,
          correctAttempts,
          difficultyIndex: b,
          discriminationIndex: aMapped,
          calibratedAt: now,
        },
      })
    );
    calibratedItems.push({ questionId, b, a: aMapped, n: scores.length, p });
  }

  await prisma.$transaction(writes);

  return { examId, calibrated: calibratedItems.length, skipped, items: calibratedItems, calibratedAt: now };
}
