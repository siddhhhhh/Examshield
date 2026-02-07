import { getRedis } from '../db/redis.js';
import { CACHE_TTL_SECONDS, HEARTBEAT_TTL_SEC } from '../constants.js';

/**
 * Get a JSON value from Redis cache. Returns null if missing or Redis disabled.
 * @param {string} key - Cache key
 * @returns {Promise<object | string | null>}
 */
export async function cacheGet(key) {
  const redis = getRedis();
  if (!redis) return null;
  try {
    const raw = await redis.get(key);
    if (raw == null) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  } catch {
    return null;
  }
}

/**
 * Set a value in Redis cache with TTL. No-op if Redis disabled.
 * @param {string} key - Cache key
 * @param {object | string} value - Value to store (objects are JSON.stringify'd)
 * @param {number} [ttlSeconds] - TTL in seconds (default from CACHE_TTL_SECONDS)
 */
export async function cacheSet(key, value, ttlSeconds = CACHE_TTL_SECONDS) {
  const redis = getRedis();
  if (!redis) return;
  try {
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    await redis.setex(key, ttlSeconds, serialized);
  } catch {
    // ignore cache set errors
  }
}

/**
 * Delete one or more keys from Redis. No-op if Redis disabled.
 * @param {...string} keys - Cache keys to delete
 */
export async function cacheDel(...keys) {
  const redis = getRedis();
  if (!redis || keys.length === 0) return;
  try {
    await redis.del(...keys);
  } catch {
    // ignore cache delete errors
  }
}

/**
 * Build a cache key with optional prefix.
 * @param {string} prefix - Key prefix (e.g. 'user')
 * @param {string} id - Identifier
 * @returns {string}
 */
export function cacheKey(prefix, id) {
  return `${prefix}:${id}`;
}

/**
 * Set last-seen heartbeat for an attempt (Part 2). No-op if Redis disabled.
 * @param {string} attemptId
 */
export async function setHeartbeat(attemptId) {
  await cacheSet(
    cacheKey('last_seen', attemptId),
    { at: new Date().toISOString() },
    HEARTBEAT_TTL_SEC
  );
}

/**
 * Invalidate attempt-related cache keys after submit/auto-submit.
 * @param {string} attemptId
 * @param {string} examId
 * @param {string} studentId
 */
export async function invalidateAttemptCaches(attemptId, examId, studentId) {
  const keys = [
    cacheKey('attempt_questions', attemptId),
    cacheKey('attempt_time', attemptId),
    cacheKey('in_progress_attempt', `${studentId}:${examId}`),
  ];
  await cacheDel(...keys);
}
