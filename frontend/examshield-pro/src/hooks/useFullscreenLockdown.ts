/**
 * useFullscreenLockdown Hook
 * 
 * Monitors and enforces fullscreen mode during exams.
 * Detects exits, triggers warnings, and auto-submits if violations occur.
 */

import { useEffect, useCallback, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/hooks/useAppDispatch';
import {
  setFullscreenActive,
  incrementFullscreenExitAttempts,
  setFullscreenWarningShown,
  submitExam,
} from '@/store/slices/examSlice';
import { addAuditEvent } from '@/store/slices/dataSlice';
import {
  isFullscreen,
  getFullscreenChangeEvent,
  isMobileDevice,
} from '@/utils/fullscreenUtils';
import { generateEventHash } from '@/lib/examUtils';
import { saveAndSyncAuditLog } from '@/lib/auditLogSync';

interface UseFullscreenLockdownProps {
  attemptId: string;
  studentId: string;
  enabled: boolean;
  backendAttemptId?: string | null;
  onWarningRequired: () => void;
  onAutoSubmitRequired: () => void;
  onFullscreenChange?: (isActive: boolean) => void;
}

export const useFullscreenLockdown = ({
  attemptId,
  studentId,
  enabled,
  backendAttemptId,
  onWarningRequired,
  onAutoSubmitRequired,
  onFullscreenChange,
}: UseFullscreenLockdownProps) => {
  const dispatch = useAppDispatch();
  const { fullscreenState, examStatus } = useAppSelector((s) => s.exam);
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const isProcessingRef = useRef(false);
  const lastCheckRef = useRef<boolean>(false);

  /**
   * Log audit event for fullscreen actions
   * Sends to backend for immutable audit trail
   */
  const logFullscreenEvent = useCallback(
    async (
      type:
        | 'fullscreen-requested'
        | 'fullscreen-entered'
        | 'fullscreen-exit-attempt'
        | 'fullscreen-warning-shown'
        | 'exam-terminated-fullscreen',
      details: string,
      backendAttemptId?: string | null
    ) => {
      const clientTimestamp = new Date().toISOString();
      const eventData = `${attemptId}-${studentId}-${type}-${clientTimestamp}-${details}`;
      const hash = generateEventHash(eventData);

      // Map to backend event types (use underscores for consistency)
      const backendEventType = type === 'fullscreen-requested' ? 'fullscreen_requested' :
        type === 'fullscreen-entered' ? 'fullscreen_entered' :
        type === 'fullscreen-exit-attempt' ? 'fullscreen_exit_attempt' :
        type === 'fullscreen-warning-shown' ? 'fullscreen_warning_shown' :
        'exam_terminated';

      // Add to Redux for local state
      dispatch(
        addAuditEvent({
          id: crypto.randomUUID(),
          attemptId,
          studentId,
          type,
          timestamp: clientTimestamp,
          details,
          hash,
        })
      );

      // Send to backend for immutable audit trail (with offline support)
      const effectiveBackendAttemptId = backendAttemptId || (typeof backendAttemptId === "string" ? backendAttemptId : null);
      if (effectiveBackendAttemptId) {
        await saveAndSyncAuditLog(
          accessToken && typeof accessToken === "string" ? accessToken : null,
          effectiveBackendAttemptId,
          backendEventType,
          { message: details, exitAttempts: fullscreenState.exitAttempts },
          clientTimestamp
        );
      }
    },
    [attemptId, studentId, dispatch, accessToken, fullscreenState.exitAttempts, backendAttemptId]
  );

  /**
   * Handle fullscreen exit detection
   */
  const handleFullscreenExit = useCallback(async () => {
    if (isProcessingRef.current || !enabled || examStatus !== 'in-progress') {
      return;
    }

    isProcessingRef.current = true;

    // Increment exit attempts
    dispatch(incrementFullscreenExitAttempts());
    const newExitAttempts = fullscreenState.exitAttempts + 1;
    const timestamp = new Date().toISOString();

    // Log the exit attempt with detailed context
    await logFullscreenEvent(
      'fullscreen-exit-attempt',
      `Fullscreen exit detected at ${timestamp}. Violation #${newExitAttempts}. Method: User exited fullscreen (ESC key, browser controls, or window action). ${newExitAttempts === 1 ? 'First warning will be issued.' : 'Exam will be terminated.'}`,
      backendAttemptId
    );

    console.warn(`[ExamShield] Fullscreen exit attempt #${newExitAttempts} detected at ${timestamp}`);

    // First exit - show warning
    if (newExitAttempts === 1 && !fullscreenState.warningShown) {
      dispatch(setFullscreenWarningShown(true));
      onWarningRequired();
    }
    // Second or subsequent exit - auto-submit
    else if (newExitAttempts >= 2) {
      await logFullscreenEvent(
        'exam-terminated-fullscreen',
        `Exam termination initiated at ${timestamp}. Total violations: ${newExitAttempts}. Reason: Multiple fullscreen exit attempts exceeded allowed limit (1 warning, then termination). Auto-submit in progress.`,
        backendAttemptId
      );
      onAutoSubmitRequired();
    }

    setTimeout(() => {
      isProcessingRef.current = false;
    }, 500);
  }, [
    enabled,
    examStatus,
    fullscreenState.exitAttempts,
    fullscreenState.warningShown,
    dispatch,
    logFullscreenEvent,
    onWarningRequired,
    onAutoSubmitRequired,
  ]);

  /**
   * Monitor fullscreen state changes
   */
  const checkFullscreenState = useCallback(() => {
    const currentlyFullscreen = isFullscreen();
    
    // Update Redux state
    dispatch(setFullscreenActive(currentlyFullscreen));
    
    // Notify parent component
    if (onFullscreenChange) {
      onFullscreenChange(currentlyFullscreen);
    }

    // Detect exit (was fullscreen, now not)
    if (lastCheckRef.current && !currentlyFullscreen && enabled) {
      handleFullscreenExit();
    }

    lastCheckRef.current = currentlyFullscreen;
  }, [dispatch, enabled, handleFullscreenExit, onFullscreenChange]);

  /**
   * Set up fullscreen change listener
   */
  useEffect(() => {
    if (!enabled || examStatus !== 'in-progress') {
      return;
    }

    const eventName = getFullscreenChangeEvent();
    
    document.addEventListener(eventName, checkFullscreenState);

    // Initial check
    checkFullscreenState();

    return () => {
      document.removeEventListener(eventName, checkFullscreenState);
    };
  }, [enabled, examStatus, checkFullscreenState]);

  /**
   * Block ESC key, F11, DevTools shortcuts, tab/window switching
   */
  useEffect(() => {
    if (!enabled || examStatus !== 'in-progress') {
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key;
      const ctrl = e.ctrlKey || e.metaKey; // metaKey for Mac Cmd
      const shift = e.shiftKey;
      const alt = e.altKey;

      // Block ESC key (fullscreen exit)
      if (key === 'Escape') {
        e.preventDefault();
        console.warn('[ExamShield] ESC key blocked during exam');
        return;
      }
      
      // Block F11 key (fullscreen toggle)
      if (key === 'F11') {
        e.preventDefault();
        console.warn('[ExamShield] F11 key blocked during exam');
        return;
      }

      // Block F12 (DevTools)
      if (key === 'F12') {
        e.preventDefault();
        console.warn('[ExamShield] F12 DevTools shortcut blocked');
        void logFullscreenEvent(
          'fullscreen-exit-attempt',
          'Blocked DevTools access attempt (F12)',
          backendAttemptId
        );
        return;
      }

      // Block Ctrl+Shift+I (DevTools - Inspect)
      if (ctrl && shift && key.toLowerCase() === 'i') {
        e.preventDefault();
        console.warn('[ExamShield] Ctrl+Shift+I DevTools shortcut blocked');
        void logFullscreenEvent(
          'fullscreen-exit-attempt',
          'Blocked DevTools access attempt (Ctrl+Shift+I)',
          backendAttemptId
        );
        return;
      }

      // Block Ctrl+Shift+J (DevTools - Console)
      if (ctrl && shift && key.toLowerCase() === 'j') {
        e.preventDefault();
        console.warn('[ExamShield] Ctrl+Shift+J DevTools shortcut blocked');
        void logFullscreenEvent(
          'fullscreen-exit-attempt',
          'Blocked DevTools access attempt (Ctrl+Shift+J)',
          backendAttemptId
        );
        return;
      }

      // Block Ctrl+Shift+C (DevTools - Element picker)
      if (ctrl && shift && key.toLowerCase() === 'c') {
        e.preventDefault();
        console.warn('[ExamShield] Ctrl+Shift+C DevTools shortcut blocked');
        void logFullscreenEvent(
          'fullscreen-exit-attempt',
          'Blocked DevTools access attempt (Ctrl+Shift+C)',
          backendAttemptId
        );
        return;
      }

      // Block Ctrl+U (View Source)
      if (ctrl && !shift && key.toLowerCase() === 'u') {
        e.preventDefault();
        console.warn('[ExamShield] Ctrl+U View Source blocked');
        return;
      }

      // Block Ctrl+S (Save page)
      if (ctrl && !shift && key.toLowerCase() === 's') {
        e.preventDefault();
        console.warn('[ExamShield] Ctrl+S Save blocked');
        return;
      }

      // Block Ctrl+P (Print)
      if (ctrl && !shift && key.toLowerCase() === 'p') {
        e.preventDefault();
        console.warn('[ExamShield] Ctrl+P Print blocked');
        return;
      }

      // Block Ctrl+Tab (Next tab)
      if (ctrl && key === 'Tab' && !shift) {
        e.preventDefault();
        console.warn('[ExamShield] Ctrl+Tab tab switching blocked');
        void logFullscreenEvent(
          'fullscreen-exit-attempt',
          'Blocked tab switching attempt (Ctrl+Tab)',
          backendAttemptId
        );
        return;
      }

      // Block Ctrl+Shift+Tab (Previous tab)
      if (ctrl && shift && key === 'Tab') {
        e.preventDefault();
        console.warn('[ExamShield] Ctrl+Shift+Tab tab switching blocked');
        void logFullscreenEvent(
          'fullscreen-exit-attempt',
          'Blocked tab switching attempt (Ctrl+Shift+Tab)',
          backendAttemptId
        );
        return;
      }

      // Block Alt+Tab (Window switching - may not work in all browsers)
      if (alt && key === 'Tab') {
        e.preventDefault();
        console.warn('[ExamShield] Alt+Tab window switching blocked');
        void logFullscreenEvent(
          'fullscreen-exit-attempt',
          'Blocked window switching attempt (Alt+Tab)',
          backendAttemptId
        );
        return;
      }

      // Block Ctrl+Shift+Esc (Task Manager - Windows)
      if (ctrl && shift && key === 'Escape') {
        e.preventDefault();
        console.warn('[ExamShield] Ctrl+Shift+Esc Task Manager blocked');
        return;
      }

      // Block Alt+F4 (Close window)
      if (alt && key === 'F4') {
        e.preventDefault();
        console.warn('[ExamShield] Alt+F4 window close blocked');
        return;
      }

      // Block Windows key (if detectable)
      if (key === 'Meta' || key === 'OS') {
        e.preventDefault();
        console.warn('[ExamShield] Windows/Cmd key blocked');
        return;
      }

      // Block Ctrl+W (Close tab)
      if (ctrl && key.toLowerCase() === 'w') {
        e.preventDefault();
        console.warn('[ExamShield] Ctrl+W close tab blocked');
        return;
      }

      // Block Ctrl+N (New window)
      if (ctrl && key.toLowerCase() === 'n') {
        e.preventDefault();
        console.warn('[ExamShield] Ctrl+N new window blocked');
        return;
      }

      // Block Ctrl+T (New tab)
      if (ctrl && key.toLowerCase() === 't') {
        e.preventDefault();
        console.warn('[ExamShield] Ctrl+T new tab blocked');
        return;
      }
    };

    document.addEventListener('keydown', handleKeyDown, { capture: true });

    return () => {
      document.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [enabled, examStatus, logFullscreenEvent]);

  /**
   * Monitor tab visibility changes (detect tab/window switching)
   */
  useEffect(() => {
    if (!enabled || examStatus !== 'in-progress') {
      return;
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        const timestamp = new Date().toISOString();
        console.warn(`[ExamShield] Tab/Window switch detected at ${timestamp}`);
        
        void logFullscreenEvent(
          'fullscreen-exit-attempt',
          `Tab switched or window minimized detected at ${timestamp}. User attention diverted from exam.`,
          backendAttemptId
        );

        // Treat as a fullscreen exit attempt
        void handleFullscreenExit();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, examStatus, logFullscreenEvent, handleFullscreenExit]);

  /**
   * Monitor window blur (detect focus loss - user switching, other apps)
   */
  useEffect(() => {
    if (!enabled || examStatus !== 'in-progress') {
      return;
    }

    const handleBlur = () => {
      const timestamp = new Date().toISOString();
      console.warn(`[ExamShield] Window focus lost at ${timestamp}`);
      
      void logFullscreenEvent(
        'fullscreen-exit-attempt',
        `Window focus lost at ${timestamp}. Possible user switching, Alt+Tab, or other application activated.`,
        backendAttemptId
      );

      // Treat as a fullscreen exit attempt
      void handleFullscreenExit();
    };

    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('blur', handleBlur);
    };
  }, [enabled, examStatus, logFullscreenEvent, handleFullscreenExit]);

  /**
   * Block right-click context menu
   */
  useEffect(() => {
    if (!enabled || examStatus !== 'in-progress') {
      return;
    }

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      console.warn('[ExamShield] Right-click context menu blocked');
      return false;
    };

    document.addEventListener('contextmenu', handleContextMenu);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [enabled, examStatus]);

  return {
    isFullscreen: fullscreenState.isActive,
    exitAttempts: fullscreenState.exitAttempts,
    warningShown: fullscreenState.warningShown,
    isMobile: isMobileDevice(),
    logFullscreenEvent,
  };
};
