// Subscribe to live monitoring events for a single exam.
//
// Behaviour:
//   - Opens (or reuses) the /instructor socket, authenticated with the current JWT.
//   - Emits `join_exam` and stores the server's presence snapshot.
//   - Tracks rolling lists of violations, connection events, attempt updates.
//   - Maintains an online/offline map of students (from presence events + the initial snapshot).
//   - Re-emits `join_exam` automatically on reconnect so we don't lose the room.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { getSocket } from "@/lib/socket";

export interface LiveViolation {
  id: string;
  attemptId: string;
  examId: string;
  studentId: string;
  violationType: string;
  severity: "low" | "medium" | "high" | "critical";
  details: unknown;
  autoDetected: boolean;
  createdAt: string;
}

export interface LiveConnectionEvent {
  attemptId: string;
  examId: string;
  studentId: string;
  eventType: "disconnect" | "reconnect";
  durationSeconds: number | null;
  at: string;
}

export interface LiveAttemptUpdate {
  attemptId: string;
  examId: string;
  studentId: string;
  status: string;
  score: number | null;
  maxScore: number | null;
  at: string;
}

interface PresenceEvent {
  studentId: string;
  examId: string;
  online: boolean;
  at: string;
}

interface JoinAck {
  ok: boolean;
  examId?: string;
  onlineStudents?: string[];
  error?: string;
}

const MAX_HISTORY = 200;

function prependCapped<T>(list: T[], item: T, cap = MAX_HISTORY): T[] {
  const next = [item, ...list];
  return next.length > cap ? next.slice(0, cap) : next;
}

export function useExamMonitor(examId: string | null | undefined) {
  const accessToken = useAppSelector((s) => s.auth.accessToken);

  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [onlineStudentIds, setOnlineStudentIds] = useState<Set<string>>(new Set());
  const [violations, setViolations] = useState<LiveViolation[]>([]);
  const [connectionEvents, setConnectionEvents] = useState<LiveConnectionEvent[]>([]);
  const [attemptUpdates, setAttemptUpdates] = useState<LiveAttemptUpdate[]>([]);

  // Ref-mirror to avoid stale closures inside socket listeners.
  const examIdRef = useRef<string | null | undefined>(examId);
  examIdRef.current = examId;

  const clearStream = useCallback(() => {
    setViolations([]);
    setConnectionEvents([]);
    setAttemptUpdates([]);
    setOnlineStudentIds(new Set());
  }, []);

  useEffect(() => {
    if (!accessToken || !examId) {
      setIsConnected(false);
      return;
    }

    const socket = getSocket("instructor", accessToken);
    let cancelled = false;

    const join = () => {
      socket.emit("join_exam", examId, (ack: JoinAck) => {
        if (cancelled) return;
        if (!ack?.ok) {
          setConnectionError(ack?.error || "Failed to join exam room");
          return;
        }
        setConnectionError(null);
        if (Array.isArray(ack.onlineStudents)) {
          setOnlineStudentIds(new Set(ack.onlineStudents));
        }
      });
    };

    const onConnect = () => {
      setIsConnected(true);
      setConnectionError(null);
      join();
    };
    const onDisconnect = () => setIsConnected(false);
    const onConnectError = (err: Error) => {
      setIsConnected(false);
      setConnectionError(err?.message || "connection error");
    };

    const onViolation = (v: LiveViolation) => {
      if (v.examId !== examIdRef.current) return;
      setViolations((prev) => prependCapped(prev, v));
    };
    const onConnEvent = (e: LiveConnectionEvent) => {
      if (e.examId !== examIdRef.current) return;
      setConnectionEvents((prev) => prependCapped(prev, e));
    };
    const onAttempt = (a: LiveAttemptUpdate) => {
      if (a.examId !== examIdRef.current) return;
      setAttemptUpdates((prev) => prependCapped(prev, a));
    };
    const onPresence = (p: PresenceEvent) => {
      if (p.examId !== examIdRef.current) return;
      setOnlineStudentIds((prev) => {
        const next = new Set(prev);
        if (p.online) next.add(p.studentId);
        else next.delete(p.studentId);
        return next;
      });
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("violation", onViolation);
    socket.on("connection", onConnEvent);
    socket.on("attempt", onAttempt);
    socket.on("presence", onPresence);

    // If already connected (singleton reuse), join immediately.
    if (socket.connected) {
      setIsConnected(true);
      join();
    }

    return () => {
      cancelled = true;
      // Leave the room but keep the socket alive — Monitor may switch to another exam.
      socket.emit("leave_exam", examId, () => { /* ignore ack */ });
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.off("violation", onViolation);
      socket.off("connection", onConnEvent);
      socket.off("attempt", onAttempt);
      socket.off("presence", onPresence);
    };
  }, [accessToken, examId]);

  const submissionCount = useMemo(() => {
    // Unique attemptIds that have reached a terminal status in the live stream.
    const submitted = new Set<string>();
    for (const u of attemptUpdates) {
      if (["submitted", "auto_submitted", "graded"].includes(u.status)) {
        submitted.add(u.attemptId);
      }
    }
    return submitted.size;
  }, [attemptUpdates]);

  return {
    isConnected,
    connectionError,
    onlineStudentIds,
    violations,
    connectionEvents,
    attemptUpdates,
    submissionCount,
    clearStream,
  };
}
