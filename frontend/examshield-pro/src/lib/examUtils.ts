import type { ApiExam } from "@/lib/api";
import type { Exam, Question } from "@/data/mockData";

export function apiExamToExam(api: ApiExam): Exam {
  const now = Date.now();
  const start = new Date(api.startTime).getTime();
  const end = new Date(api.endTime).getTime();
  const settings = (api.settings || {}) as Record<string, unknown>;
  let status: Exam["status"] = "upcoming";
  if (settings.archived === true) status = "archived";
  else if (now > end) status = "completed";
  else if (now >= start && now <= end) status = "in-progress";
  else status = "upcoming";
  return {
    id: api.id,
    title: api.title,
    description: api.description ?? "",
    duration: api.durationMinutes,
    totalQuestions: 0,
    status,
    date: api.startTime,
    instructorId: api.createdById,
    courseCode: (settings.courseCode as string) ?? "",
    startTime: api.startTime,
    endTime: api.endTime,
    isPublished: api.isPublished,
    settings,
  };
}

/**
 * Generate a short deterministic hex hash for client-side event IDs.
 * Lightweight DJB2-based hash to avoid async subtle crypto usage in UI code.
 */
export function generateEventHash(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = (h << 5) + h + input.charCodeAt(i);
    h = h & 0xffffffff;
  }
  // Return zero-padded 8-char hex
  return (h >>> 0).toString(16).padStart(8, "0");
}

/**
 * Deterministic seeded shuffle (Fisher-Yates) using a simple string-seeded PRNG.
 */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  // Simple xorshift-like PRNG seeded from string
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  }
  const rand = () => {
    // xorshift32
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) / 4294967295;
  };
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Auto-grade objective questions client-side.
 * Returns { autoScore, totalPoints, hasManualQuestions }.
 */
export function autoGradeAttempt(
  questions: Question[],
  answers: Record<string, string | number | undefined>
): { autoScore: number; totalPoints: number; hasManualQuestions: boolean } {
  let autoScore = 0;
  let totalPoints = 0;
  let hasManualQuestions = false;

  for (const q of questions) {
    const pts = Number(q.points) || 0;
    totalPoints += pts;

    const isObjective = q.type === "mcq" || q.type === "true-false";
    if (!isObjective) {
      hasManualQuestions = true;
      continue;
    }

    const ans = answers[q.id];
    if (ans === undefined || ans === null || ans === "") continue;

    const numericAns = typeof ans === "number" ? ans : Number(ans);
    if (!Number.isNaN(numericAns) && q.correctAnswer != null) {
      if (numericAns === Number(q.correctAnswer)) {
        autoScore += pts;
      }
    }
  }

  return { autoScore, totalPoints, hasManualQuestions };
}
