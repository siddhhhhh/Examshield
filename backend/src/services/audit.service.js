import prisma from '../db/connection.js';
import { computeAuditHash } from '../utils/auditHash.js';

const GENESIS_HASH = 'GENESIS';

/**
 * Get the previous log hash for an attempt (last AuditLog's logHash).
 * @param {string} attemptId
 * @returns {Promise<string|null>}
 */
export async function getPreviousLogHash(attemptId) {
  const last = await prisma.auditLog.findFirst({
    where: { attemptId },
    orderBy: { serverTimestamp: 'asc' },
    select: { logHash: true },
  });
  return last ? last.logHash : null;
}

/**
 * Fetch the most recent audit log's hash (for chaining). Uses descending order to get latest.
 * @param {string} attemptId
 * @returns {Promise<string|null>}
 */
export async function getLatestLogHash(attemptId) {
  const last = await prisma.auditLog.findFirst({
    where: { attemptId },
    orderBy: { serverTimestamp: 'desc' },
    select: { logHash: true },
  });
  return last ? last.logHash : null;
}

/**
 * Append an audit log entry with chained hash. Computes previousLogHash from last entry if not provided.
 * @param {object} params
 * @param {string} params.attemptId
 * @param {string} params.eventType
 * @param {object} params.eventData
 * @param {Date} [params.serverTimestamp=new Date()]
 * @param {Date|null} [params.clientTimestamp]
 * @param {string|null} [params.ipAddress]
 * @param {string|null} [params.userAgent]
 * @returns {Promise<import('@prisma/client').AuditLog>}
 */
export async function appendAuditLog({
  attemptId,
  eventType,
  eventData,
  serverTimestamp = new Date(),
  clientTimestamp = null,
  ipAddress = null,
  userAgent = null,
}) {
  const latestHash = await getLatestLogHash(attemptId);
  const prevForCompute = latestHash ?? GENESIS_HASH;
  const logHash = computeAuditHash(
    prevForCompute,
    eventType,
    eventData,
    serverTimestamp,
    clientTimestamp
  );

  return prisma.auditLog.create({
    data: {
      attemptId,
      eventType,
      eventData,
      serverTimestamp,
      clientTimestamp,
      ipAddress,
      userAgent,
      previousLogHash: latestHash,
      logHash,
    },
  });
}
