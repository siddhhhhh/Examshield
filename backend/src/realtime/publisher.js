// Publishers fan domain events out to the live-monitoring channel.
//
// All functions are *fire-and-forget* and *never throw* — realtime is a UX nicety and must not
// take down the request path. If sockets aren't attached, or there's no instructor watching,
// these are cheap no-ops.

import prisma from '../db/connection.js';
import { getInstructorNs, examRoom } from './socketServer.js';

function safeEmit(examId, eventName, payload) {
  try {
    const ns = getInstructorNs();
    if (!ns) return;
    ns.to(examRoom(examId)).emit(eventName, payload);
  } catch (err) {
    // Swallow — never let realtime break the request.
    console.warn(`[realtime] failed to emit ${eventName}:`, err.message);
  }
}

/** Look up the examId for an attempt. Cached implicitly by Prisma's query cache when present. */
async function examIdForAttempt(attemptId) {
  if (!attemptId) return null;
  try {
    const a = await prisma.examAttempt.findUnique({
      where: { id: attemptId },
      select: { examId: true, studentId: true },
    });
    return a; // { examId, studentId } or null
  } catch {
    return null;
  }
}

/**
 * Publish a newly-created IntegrityViolation.
 * @param {import('@prisma/client').IntegrityViolation} violation
 */
export async function publishViolation(violation) {
  if (!violation?.attemptId) return;
  const attempt = await examIdForAttempt(violation.attemptId);
  if (!attempt) return;
  safeEmit(attempt.examId, 'violation', {
    id: violation.id,
    attemptId: violation.attemptId,
    examId: attempt.examId,
    studentId: attempt.studentId,
    violationType: violation.violationType,
    severity: violation.severity,
    details: violation.details,
    autoDetected: violation.autoDetected,
    createdAt: violation.createdAt,
  });
}

/**
 * Publish a connection-event update (disconnect / reconnect from the student client).
 */
export async function publishConnectionEvent({ attemptId, eventType, durationSeconds }) {
  const attempt = await examIdForAttempt(attemptId);
  if (!attempt) return;
  safeEmit(attempt.examId, 'connection', {
    attemptId,
    examId: attempt.examId,
    studentId: attempt.studentId,
    eventType, // 'disconnect' | 'reconnect'
    durationSeconds: durationSeconds ?? null,
    at: new Date().toISOString(),
  });
}

/**
 * Publish a status change on an attempt (submitted, auto_submitted, graded, etc.).
 * @param {object} args
 * @param {string} args.attemptId
 * @param {string} args.status
 * @param {string} [args.examId]   - optional; looked up if not provided
 * @param {string} [args.studentId]
 * @param {number} [args.score]
 * @param {number} [args.maxScore]
 */
export async function publishAttemptUpdate({ attemptId, status, examId, studentId, score, maxScore }) {
  let resolvedExamId = examId;
  let resolvedStudentId = studentId;
  if (!resolvedExamId || !resolvedStudentId) {
    const attempt = await examIdForAttempt(attemptId);
    if (!attempt) return;
    resolvedExamId = resolvedExamId || attempt.examId;
    resolvedStudentId = resolvedStudentId || attempt.studentId;
  }
  safeEmit(resolvedExamId, 'attempt', {
    attemptId,
    examId: resolvedExamId,
    studentId: resolvedStudentId,
    status,
    score: score ?? null,
    maxScore: maxScore ?? null,
    at: new Date().toISOString(),
  });
}
