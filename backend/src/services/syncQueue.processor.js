import prisma from '../db/connection.js';
import { getRedis } from '../db/redis.js';
import { appendAuditLog } from './audit.service.js';
import { recordSyncFailure } from './integrity.service.js';
import { SYNC_QUEUE_MAX_RETRIES } from '../constants.js';

const LOCK_TTL_SECONDS = 60;
const LOCK_PREFIX = 'lock:sync:';

/**
 * Try to acquire a Redis lock. Returns token if acquired, null otherwise.
 * @param {string} attemptId
 * @returns {Promise<string|null>} token to pass to releaseLock
 */
export async function acquireLock(attemptId) {
  const redis = getRedis();
  if (!redis) return 'no-redis';
  const key = LOCK_PREFIX + attemptId;
  const token = Math.random().toString(36).slice(2) + Date.now();
  const acquired = await redis.set(key, token, 'EX', LOCK_TTL_SECONDS, 'NX');
  return acquired === 'OK' ? token : null;
}

/**
 * Release lock if we own it.
 * @param {string} attemptId
 * @param {string} token
 */
export async function releaseLock(attemptId, token) {
  if (token === 'no-redis') return;
  const redis = getRedis();
  if (!redis) return;
  const key = LOCK_PREFIX + attemptId;
  const script = `
    if redis.call("get", KEYS[1]) == ARGV[1] then
      return redis.call("del", KEYS[1])
    end
    return 0
  `;
  await redis.eval(script, 1, key, token);
}

/**
 * Process pending SyncQueue items for an attempt. Call with attemptId or process all pending.
 * @param {string} [attemptId] - if provided, only process this attempt
 * @returns {Promise<{ processed: number, failed: number }>}
 */
export async function processSyncQueue(attemptId) {
  const where = { status: 'pending' };
  if (attemptId) where.attemptId = attemptId;

  const items = await prisma.syncQueue.findMany({
    where,
    orderBy: { createdAt: 'asc' },
  });

  const byAttempt = {};
  for (const item of items) {
    if (!byAttempt[item.attemptId]) byAttempt[item.attemptId] = [];
    byAttempt[item.attemptId].push(item);
  }

  let processed = 0;
  let failed = 0;

  for (const aid of Object.keys(byAttempt)) {
    const token = await acquireLock(aid);
    if (!token) continue;
    try {
      for (const item of byAttempt[aid]) {
        const result = await processOneItem(item);
        if (result) processed++; else failed++;
      }
    } finally {
      await releaseLock(aid, token);
    }
  }

  return { processed, failed };
}

async function processOneItem(item) {
  const { attemptId, payload, id, retryCount } = item;
  if (retryCount >= SYNC_QUEUE_MAX_RETRIES) {
    await prisma.syncQueue.update({
      where: { id: item.id },
      data: { status: 'failed', errorMessage: 'Max retries exceeded' },
    });
    await recordSyncFailure(attemptId, { syncQueueId: item.id, retryCount });
    return false;
  }

  const { questionId, answerText, answerData, version, clientTimestamp } = payload || {};
  if (!questionId || version == null) {
    await prisma.syncQueue.update({
      where: { id: item.id },
      data: { status: 'failed', errorMessage: 'Invalid payload', retryCount: retryCount + 1 },
    });
    return false;
  }

  try {
    const latest = await prisma.studentAnswer.findFirst({
      where: { attemptId, questionId },
      orderBy: { version: 'desc' },
    });
    if (latest && version <= latest.version) {
      await prisma.syncQueue.update({
        where: { id: item.id },
        data: { status: 'completed', processedAt: new Date() },
      });
      return true;
    }

    const savedAtClient = clientTimestamp ? new Date(clientTimestamp) : new Date();
    await prisma.studentAnswer.create({
      data: {
        attemptId,
        questionId,
        answerText: answerText ?? null,
        answerData: answerData ?? null,
        version,
        savedAtClient,
      },
    });
    const now = new Date();
    await appendAuditLog({
      attemptId,
      eventType: 'answer_save',
      eventData: { questionId, version },
      serverTimestamp: now,
      clientTimestamp: clientTimestamp ? new Date(clientTimestamp) : null,
    });
    await prisma.syncQueue.update({
      where: { id: item.id },
      data: { status: 'completed', processedAt: now },
    });
    return true;
  } catch (err) {
    await prisma.syncQueue.update({
      where: { id: item.id },
      data: {
        status: 'failed',
        errorMessage: err?.message?.slice(0, 500) || 'Unknown error',
        retryCount: retryCount + 1,
      },
    });
    if (retryCount + 1 >= SYNC_QUEUE_MAX_RETRIES) {
      await recordSyncFailure(attemptId, { syncQueueId: item.id, error: err?.message });
    }
    return false;
  }
}
