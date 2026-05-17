import { getRedis } from '../db/redis.js';
import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { RATE_LIMIT_ANSWER_WINDOW_SEC, RATE_LIMIT_ANSWER_MAX } from '../constants.js';

const KEY_PREFIX = 'ratelimit:answer:';

/**
 * Rate limit by user ID (for answer/sync endpoints).
 * Uses Redis fixed window: key = ratelimit:answer:{userId}, INCR, EXPIRE on first hit.
 * If Redis disabled, allows all (no in-memory fallback to keep stateless).
 */
export const rateLimitAnswer = asyncHandler(async (req, res, next) => {
  const redis = getRedis();
  if (!redis) {
    return next();
  }

  const userId = req.user?.id;
  if (!userId) {
    return next();
  }

  const key = KEY_PREFIX + userId;
  try {
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, RATE_LIMIT_ANSWER_WINDOW_SEC);
    }
    if (count > RATE_LIMIT_ANSWER_MAX) {
      throw new ApiError(429, 'Too many answer requests; try again later');
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    // Redis error: allow request
  }
  next();
});

/**
 * IP-based rate limiter factory. Used for unauthenticated endpoints like /auth/login and
 * /auth/register where we have no userId but absolutely need brute-force protection.
 *
 * Uses Redis sliding-window when available, falls back to a process-local Map otherwise.
 * The fallback is intentional: even on a single dev node, leaving login open is unsafe,
 * and the cost of a small Map is negligible.
 *
 * @param {object} opts
 * @param {string} opts.prefix   - Redis/memory key namespace (e.g. "login", "register")
 * @param {number} opts.windowSec
 * @param {number} opts.max
 * @param {string} [opts.message]
 * @returns {import('express').RequestHandler}
 */
export function rateLimitByIp(opts) {
  const { prefix, windowSec, max, message } = opts;
  if (!prefix || !windowSec || !max) {
    throw new Error('rateLimitByIp: prefix, windowSec, and max are required');
  }
  const memStore = new Map(); // ip -> { count, resetAt }

  return asyncHandler(async (req, _res, next) => {
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    const limitMessage = message || 'Too many requests. Please slow down.';

    const redis = getRedis();
    if (redis) {
      const key = `ratelimit:${prefix}:${ip}`;
      try {
        const count = await redis.incr(key);
        if (count === 1) await redis.expire(key, windowSec);
        if (count > max) throw new ApiError(429, limitMessage);
        return next();
      } catch (err) {
        if (err instanceof ApiError) throw err;
        // Fall through to in-memory fallback on Redis error.
      }
    }

    const now = Date.now();
    const entry = memStore.get(ip);
    if (!entry || entry.resetAt <= now) {
      memStore.set(ip, { count: 1, resetAt: now + windowSec * 1000 });
    } else {
      entry.count++;
      if (entry.count > max) {
        throw new ApiError(429, limitMessage);
      }
    }
    // Bound memory with opportunistic cleanup of expired entries.
    if (memStore.size > 10000) {
      for (const [k, v] of memStore) if (v.resetAt <= now) memStore.delete(k);
    }
    next();
  });
}
