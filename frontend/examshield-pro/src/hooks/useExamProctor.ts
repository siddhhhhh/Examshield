import { useEffect, useRef, useCallback } from "react";
import { useAppDispatch, useAppSelector } from "@/hooks/useAppDispatch";
import { addAuditEvent } from "@/store/slices/dataSlice";
import { generateEventHash } from "@/lib/examUtils";
import { saveAndSyncAuditLog } from "@/lib/auditLogSync";

interface ProctoringStats {
  tabSwitches: number;
  copyAttempts: number;
  pasteAttempts: number;
}

interface UseExamProctorOptions {
  attemptId: string;
  studentId: string;
  enabled: boolean;
  backendAttemptId?: string | null;
}

/**
 * Detects tab-switches (alt-tab / visibility change), copy (Ctrl+C) and paste (Ctrl+V)
 * attempts during an active exam and logs them as audit events.
 * Sends events to backend for immutable audit trail.
 */
export function useExamProctor({ attemptId, studentId, enabled, backendAttemptId }: UseExamProctorOptions) {
  const dispatch = useAppDispatch();
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const stats = useRef<ProctoringStats>({ tabSwitches: 0, copyAttempts: 0, pasteAttempts: 0 });

  const logEvent = useCallback(
    async (type: "tab-switch" | "copy-attempt" | "paste-attempt", details: string) => {
      const clientTimestamp = new Date().toISOString();
      
      // Map to backend event types (use underscores for consistency with AuditLogs display)
      const backendEventType = type === "tab-switch" ? "tab_switch" : type === "copy-attempt" ? "copy_detected" : "paste_detected";
      
      // Add to Redux for local state
      dispatch(
        addAuditEvent({
          id: crypto.randomUUID(),
          attemptId,
          studentId,
          type,
          timestamp: clientTimestamp,
          details,
          hash: generateEventHash(`${type}-${attemptId}-${Date.now()}`),
        })
      );

      // Send to backend for immutable audit trail (with offline support)
      if (backendAttemptId) {
        await saveAndSyncAuditLog(
          accessToken && typeof accessToken === "string" ? accessToken : null,
          backendAttemptId,
          backendEventType,
          { message: details, occurrence: stats.current[type === "tab-switch" ? "tabSwitches" : type === "copy-attempt" ? "copyAttempts" : "pasteAttempts"] },
          clientTimestamp
        );
      }
    },
    [dispatch, attemptId, studentId, accessToken, backendAttemptId]
  );

  // ── Tab switch / alt-tab detection ──────────────────────────
  useEffect(() => {
    if (!enabled) return;

    const handleVisibilityChange = () => {
      if (document.hidden && enabled) {
        stats.current.tabSwitches += 1;
        void logEvent(
          "tab-switch",
          `Student switched away from exam tab (occurrence #${stats.current.tabSwitches})`
        );
      }
    };

    const handleBlur = () => {
      // Catches alt-tab even when visibility API doesn't fire
      if (enabled) {
        stats.current.tabSwitches += 1;
        void logEvent(
          "tab-switch",
          `Window lost focus — possible alt-tab (occurrence #${stats.current.tabSwitches})`
        );
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
    };
  }, [enabled, logEvent]);

  // ── Copy / Paste detection ──────────────────────────────────
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+C or Cmd+C
      if ((e.ctrlKey || e.metaKey) && e.key === "c" && enabled) {
        e.preventDefault();
        stats.current.copyAttempts += 1;
        void logEvent(
          "copy-attempt",
          `Copy attempt blocked (Ctrl/Cmd+C) — occurrence #${stats.current.copyAttempts}`
        );
      }
      // Ctrl+V or Cmd+V
      if ((e.ctrlKey || e.metaKey) && e.key === "v" && enabled) {
        e.preventDefault();
        stats.current.pasteAttempts += 1;
        void logEvent(
          "paste-attempt",
          `Paste attempt blocked (Ctrl/Cmd+V) — occurrence #${stats.current.pasteAttempts}`
        );
      }
    };

    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
    };

    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
    };

    // Also block right-click context menu
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    window.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("copy", handleCopy, true);
    document.addEventListener("paste", handlePaste, true);
    document.addEventListener("contextmenu", handleContextMenu, true);

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("copy", handleCopy, true);
      document.removeEventListener("paste", handlePaste, true);
      document.removeEventListener("contextmenu", handleContextMenu, true);
    };
  }, [enabled, logEvent]);

  return stats.current;
}
