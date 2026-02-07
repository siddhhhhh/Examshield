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
