import prisma from '../db/connection.js';
import { publishViolation } from '../realtime/publisher.js';

const DEFAULT_RESUME_THRESHOLD = 10;
const SEVERITY_MAP = {
  excessive_resumes: 'medium',
  sync_failure: 'high',
  time_anomaly: 'medium',
  duplicate_submit: 'high',
  audit_chain_break: 'critical',
};

/**
 * Create an integrity violation record.
 * @param {object} params
 * @param {string} params.attemptId
 * @param {string} params.violationType
 * @param {string} [params.severity] - low | medium | high | critical; defaults from SEVERITY_MAP or 'low'
 * @param {object} [params.details={}]
 * @returns {Promise<import('@prisma/client').IntegrityViolation>}
 */
export async function createViolation({ attemptId, violationType, severity, details = {} }) {
  const severityValue = severity ?? SEVERITY_MAP[violationType] ?? 'low';
  const violation = await prisma.integrityViolation.create({
    data: {
      attemptId,
      violationType,
      severity: severityValue,
      details,
      autoDetected: true,
    },
  });
  // Fire-and-forget realtime fan-out. publishViolation never throws.
  publishViolation(violation);
  return violation;
}

/**
 * Count audit log events of type session_resume or checkpoint_save for an attempt.
 * If count > threshold, create an "excessive_resumes" violation.
 * @param {string} attemptId
 * @param {number} [threshold=DEFAULT_RESUME_THRESHOLD]
 * @returns {Promise<{ count: number, violationCreated: boolean }>}
 */
export async function checkResumeCount(attemptId, threshold = DEFAULT_RESUME_THRESHOLD) {
  const count = await prisma.auditLog.count({
    where: {
      attemptId,
      eventType: { in: ['session_resume', 'checkpoint_save'] },
    },
  });

  if (count > threshold) {
    await createViolation({
      attemptId,
      violationType: 'excessive_resumes',
      details: { count, threshold },
    });
    return { count, violationCreated: true };
  }
  return { count, violationCreated: false };
}

/**
 * When a SyncQueue item fails (max retries or status failed), create a sync_failure violation.
 * @param {string} attemptId
 * @param {object} [details]
 */
export async function recordSyncFailure(attemptId, details = {}) {
  return createViolation({
    attemptId,
    violationType: 'sync_failure',
    details,
  });
}
