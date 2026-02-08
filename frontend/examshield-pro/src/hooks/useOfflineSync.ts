/**
 * useOfflineSync — Offline-first sync hook for the student exam lifecycle.
 *
 * Responsibilities:
 * 1. Track online/offline status via navigator.onLine + events
 * 2. Persist every answer to IndexedDB on keystroke (source of truth)
 * 3. Rehydrate answers from IndexedDB on mount (refresh recovery)
 * 4. Maintain a "pending sync" counter
 * 5. Auto-sync pending answers when connection is restored
 * 6. Log connection events for instructor/admin visibility
 */

import { useState, useEffect, useCallback, useRef } from "react";
import {
  saveAnswer,
  getAnswersByAttempt,
  getPendingCount,
  markAllSynced,
  addConnectionLog,
  type StoredAnswer,
} from "@/lib/indexedDb";
import { syncPendingAuditLogs } from "@/lib/auditLogSync";
import { useAppSelector } from "@/hooks/useAppDispatch";

interface UseOfflineSyncOptions {
  attemptId: string;
  studentId: string;
}

export function useOfflineSync({ attemptId, studentId }: UseOfflineSyncOptions) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingSync, setPendingSync] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [hydratedAnswers, setHydratedAnswers] = useState<Record<string, string | number>>({});
  const isSyncingRef = useRef(false);
  const accessToken = useAppSelector((s) => s.auth.accessToken);

  // ── Online/Offline Detection + Connection Logging ─────────
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      addConnectionLog({
        id: crypto.randomUUID(),
        studentId,
        attemptId,
        event: "online",
        timestamp: Date.now(),
      });
    };
    const handleOffline = () => {
      setIsOnline(false);
      addConnectionLog({
        id: crypto.randomUUID(),
        studentId,
        attemptId,
        event: "offline",
        timestamp: Date.now(),
      });
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [attemptId, studentId]);

  // ── Hydrate from IndexedDB on mount ───────────────────────
  useEffect(() => {
    async function hydrate() {
      try {
        const stored = await getAnswersByAttempt(attemptId);
        const answers: Record<string, string | number> = {};
        stored.forEach((s) => {
          // Try to parse as number (for MCQ answers stored as index)
          const parsed = Number(s.answer);
          answers[s.questionId] = isNaN(parsed) ? s.answer : parsed;
        });
        setHydratedAnswers(answers);

        const pending = await getPendingCount(attemptId);
        setPendingSync(pending);
      } catch {
        // IndexedDB unavailable — answers will only live in React state
      } finally {
        setIsHydrated(true);
      }
    }
    hydrate();
  }, [attemptId]);

  // ── Save answer to IndexedDB ──────────────────────────────
  const persistAnswer = useCallback(
    async (questionId: string, answer: string | number) => {
      const entry: StoredAnswer = {
        id: `${attemptId}_${questionId}`,
        attemptId,
        studentId,
        questionId,
        answer: String(answer),
        lastUpdated: Date.now(),
        status: navigator.onLine ? "synced" : "pending",
      };

      try {
        await saveAnswer(entry);
        const pending = await getPendingCount(attemptId);
        setPendingSync(pending);
      } catch {
        // IndexedDB write failed — answer is still in React state
      }
    },
    [attemptId, studentId]
  );

  // ── Simulate sync when back online ────────────────────────
  const doSync = useCallback(async () => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    setIsSyncing(true);

    // Simulate network delay for "server sync"
    await new Promise((r) => setTimeout(r, 1200));

    try {
      await markAllSynced(attemptId);
      setPendingSync(0);
    } catch {
      // Sync failed — will retry on next online event
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);
    }
  }, [attemptId]);

  // ── Auto-sync when coming back online ─────────────────────
  useEffect(() => {
    if (isOnline && pendingSync > 0 && !isSyncingRef.current) {
      const timer = setTimeout(doSync, 800);
      return () => clearTimeout(timer);
    }
  }, [isOnline, pendingSync, doSync]);

  // ── Sync audit logs when connection is restored ───────────
  useEffect(() => {
    if (isOnline && accessToken) {
      void syncPendingAuditLogs(accessToken);
    }
  }, [isOnline, accessToken]);

  // ── Sync audit logs when connection is restored ───────────
  useEffect(() => {
    if (isOnline && accessToken.current) {
      void syncPendingAuditLogs(accessToken.current);
    }
  }, [isOnline]);

  return {
    isOnline,
    isHydrated,
    hydratedAnswers,
    pendingSync,
    isSyncing,
    persistAnswer,
  };
}
