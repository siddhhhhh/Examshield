/**
 * useOfflineDemo — Custom hook for the offline exam demo (Admin page).
 *
 * Responsibilities:
 * 1. Track online/offline status via navigator.onLine + events
 * 2. Persist every answer to IndexedDB on keystroke
 * 3. Rehydrate answers from IndexedDB on mount (refresh recovery)
 * 4. Maintain a "pending sync" counter
 * 5. Simulate sync when connection is restored
 */

import { useState, useEffect, useCallback, useRef } from "react";
import {
  saveAnswer,
  getAnswersByAttempt,
  getPendingCount,
  markAllSynced,
  clearAttemptAnswers,
  type StoredAnswer,
} from "@/lib/indexedDb";

// ── Demo questions (hardcoded for the demo) ─────────────────
export interface DemoQuestion {
  id: string;
  text: string;
  type: "text" | "mcq";
  options?: string[];
  points: number;
}

export const DEMO_QUESTIONS: DemoQuestion[] = [
  {
    id: "demo-q1",
    text: "Explain the difference between process and thread in operating systems.",
    type: "text",
    points: 10,
  },
  {
    id: "demo-q2",
    text: "What is the time complexity of binary search?",
    type: "mcq",
    options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
    points: 5,
  },
  {
    id: "demo-q3",
    text: "Describe how a hash table handles collisions using chaining.",
    type: "text",
    points: 10,
  },
  {
    id: "demo-q4",
    text: "Which data structure is used for BFS traversal?",
    type: "mcq",
    options: ["Stack", "Queue", "Heap", "Tree"],
    points: 5,
  },
  {
    id: "demo-q5",
    text: "Explain the CAP theorem and its implications for distributed databases.",
    type: "text",
    points: 15,
  },
];

export const DEMO_ATTEMPT_ID = "demo-offline-attempt";

// ── Hook ────────────────────────────────────────────────────
export function useOfflineDemo() {
  // Online/offline state
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // Answers map: questionId → answer string
  const [answers, setAnswers] = useState<Record<string, string>>({});

  // Pending sync count
  const [pendingSync, setPendingSync] = useState(0);

  // Loading state for initial hydration
  const [isHydrating, setIsHydrating] = useState(true);

  // Track whether sync simulation is running
  const [isSyncing, setIsSyncing] = useState(false);

  // Event log for demo visibility
  const [eventLog, setEventLog] = useState<
    Array<{ id: string; message: string; timestamp: number; type: "info" | "warning" | "success" | "error" }>
  >([]);

  // Track save operations for visual feedback
  const [lastSavedQuestion, setLastSavedQuestion] = useState<string | null>(null);

  const addEvent = useCallback(
    (message: string, type: "info" | "warning" | "success" | "error" = "info") => {
      setEventLog((prev) => [
        { id: crypto.randomUUID(), message, timestamp: Date.now(), type },
        ...prev.slice(0, 49), // Keep last 50 events
      ]);
    },
    []
  );

  // ── Online/Offline Detection ──────────────────────────────
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      addEvent("Connection restored — ready to sync", "success");
    };
    const handleOffline = () => {
      setIsOnline(false);
      addEvent("Connection lost — answers saved locally via IndexedDB", "warning");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [addEvent]);

  // ── Hydrate from IndexedDB on mount ───────────────────────
  useEffect(() => {
    async function hydrate() {
      try {
        const stored = await getAnswersByAttempt(DEMO_ATTEMPT_ID);
        const hydrated: Record<string, string> = {};
        stored.forEach((s) => {
          hydrated[s.questionId] = s.answer;
        });
        setAnswers(hydrated);

        const pending = await getPendingCount(DEMO_ATTEMPT_ID);
        setPendingSync(pending);

        if (stored.length > 0) {
          addEvent(
            `Recovered ${stored.length} answer(s) from IndexedDB after page load`,
            "success"
          );
        } else {
          addEvent("IndexedDB initialized — no previous answers found", "info");
        }
      } catch (err) {
        addEvent("Failed to read from IndexedDB", "error");
      } finally {
        setIsHydrating(false);
      }
    }
    hydrate();
  }, [addEvent]);

  // ── Save answer on every change ───────────────────────────
  const updateAnswer = useCallback(
    async (questionId: string, answer: string) => {
      // Update React state immediately (non-blocking)
      setAnswers((prev) => ({ ...prev, [questionId]: answer }));
      setLastSavedQuestion(questionId);

      // Persist to IndexedDB
      const entry: StoredAnswer = {
        id: `${DEMO_ATTEMPT_ID}_${questionId}`,
        attemptId: DEMO_ATTEMPT_ID,
        studentId: "demo-student",
        questionId,
        answer,
        lastUpdated: Date.now(),
        status: isOnline ? "synced" : "pending",
      };

      try {
        await saveAnswer(entry);
        const pending = await getPendingCount(DEMO_ATTEMPT_ID);
        setPendingSync(pending);
      } catch (err) {
        addEvent(`Failed to save answer for ${questionId}`, "error");
      }

      // Clear visual feedback after brief delay
      setTimeout(() => setLastSavedQuestion(null), 600);
    },
    [isOnline, addEvent]
  );

  // ── Simulate sync when back online ────────────────────────
  const simulateSync = useCallback(async () => {
    if (!isOnline || isSyncing) return;
    setIsSyncing(true);
    addEvent("Syncing pending answers to server...", "info");

    // Simulate network delay
    await new Promise((r) => setTimeout(r, 1500));

    try {
      await markAllSynced(DEMO_ATTEMPT_ID);
      setPendingSync(0);
      addEvent("All answers synced successfully ✓", "success");
    } catch (err) {
      addEvent("Sync failed — will retry", "error");
    } finally {
      setIsSyncing(false);
    }
  }, [isOnline, isSyncing, addEvent]);

  // ── Auto-sync when coming back online ─────────────────────
  useEffect(() => {
    if (isOnline && pendingSync > 0 && !isSyncing) {
      // Small delay to let the banner transition show
      const timer = setTimeout(simulateSync, 1000);
      return () => clearTimeout(timer);
    }
  }, [isOnline, pendingSync, isSyncing, simulateSync]);

  // ── Reset demo ────────────────────────────────────────────
  const resetDemo = useCallback(async () => {
    await clearAttemptAnswers(DEMO_ATTEMPT_ID);
    setAnswers({});
    setPendingSync(0);
    setEventLog([]);
    addEvent("Demo reset — IndexedDB cleared", "info");
  }, [addEvent]);

  return {
    isOnline,
    isHydrating,
    answers,
    pendingSync,
    isSyncing,
    eventLog,
    lastSavedQuestion,
    updateAnswer,
    simulateSync,
    resetDemo,
    questions: DEMO_QUESTIONS,
  };
}
