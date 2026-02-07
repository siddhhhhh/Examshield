/**
 * useExamPersistence — Timer & state persistence across app crashes/refreshes.
 *
 * Responsibilities:
 * 1. Save exam state (timer, question index) to IndexedDB on every tick
 * 2. Listen to beforeunload/visibilitychange to persist state on app close
 * 3. Restore state on mount with grace period logic
 * 4. Distinguish between:
 *    - Network-only failures (timer continues)
 *    - App interruptions (timer pauses)
 */

import { useEffect, useCallback, useRef } from "react";
import {
  saveExamState,
  getExamState,
  clearExamState,
  type ExamState,
} from "@/lib/indexedDb";

interface UseExamPersistenceOptions {
  attemptId: string;
  /** Current remaining time from Redux */
  remainingTime: number;
  /** Current question index */
  currentQuestionIndex: number;
  /** Exam ID for validation */
  examId?: string;
  /** Exam object to save for restoration */
  exam?: any;
  /** Questions array to save for restoration */
  questions?: any[];
  /** Grace period in seconds (default 30s) */
  gracePeriod?: number;
  /** Callback when restored state is available */
  onRestore?: (restoredTime: number, restoredIndex: number) => void;
}

export function useExamPersistence({
  attemptId,
  remainingTime,
  currentQuestionIndex,
  examId,
  exam,
  questions,
  gracePeriod = 30,
  onRestore,
}: UseExamPersistenceOptions) {
  const hasRestored = useRef(false);
  const lastSaveRef = useRef<number>(Date.now());

  // ── Persist state to IndexedDB ────────────────────────────
  const persistState = useCallback(async () => {
    const state: ExamState = {
      attemptId,
      remainingTime,
      lastSeenAt: Date.now(),
      currentQuestionIndex,
      examId: examId || "",
      exam: exam || undefined,
      questions: questions || undefined,
    };
    try {
      await saveExamState(state);
      lastSaveRef.current = Date.now();
    } catch {
      // IndexedDB unavailable
    }
  }, [attemptId, remainingTime, currentQuestionIndex, examId, exam, questions]);

  // ── Restore state on mount ────────────────────────────────
  useEffect(() => {
    if (hasRestored.current) return;
    hasRestored.current = true;

    async function restore() {
      try {
        const stored = await getExamState(attemptId);
        if (!stored) return;

        const now = Date.now();
        const downtime = Math.floor((now - stored.lastSeenAt) / 1000);

        let restoredTime = stored.remainingTime;

        // Apply grace period logic
        if (downtime > gracePeriod) {
          // Subtract excess downtime beyond grace period
          const excess = downtime - gracePeriod;
          restoredTime = Math.max(0, stored.remainingTime - excess);
        }
        // If within grace period, no time deduction

        onRestore?.(restoredTime, stored.currentQuestionIndex);
      } catch {
        // IndexedDB unavailable
      }
    }

    restore();
  }, [attemptId, gracePeriod, onRestore]);

  // ── Save on timer tick (throttled to every 5 seconds) ─────
  useEffect(() => {
    const now = Date.now();
    // Only persist every 5 seconds to reduce IDB writes
    if (now - lastSaveRef.current >= 5000) {
      persistState();
    }
  }, [remainingTime, currentQuestionIndex, persistState]);
  
  // ── Save immediately when exam or questions change ──────────
  useEffect(() => {
    if (exam && questions && questions.length > 0) {
      persistState();
    }
  }, [exam, questions, persistState]);

  // ── Save on visibility change (tab hidden/app background) ─
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        persistState();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [persistState]);

  // ── Save on beforeunload (page close/refresh) ─────────────
  useEffect(() => {
    const handleBeforeUnload = () => {
      // Synchronous save attempt via sendBeacon or sync IDB
      persistState();
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [persistState]);

  // ── Clear state when exam is submitted ────────────────────
  const clearState = useCallback(async () => {
    try {
      await clearExamState(attemptId);
    } catch {
      // Ignore
    }
  }, [attemptId]);

  return {
    persistState,
    clearState,
  };
}
