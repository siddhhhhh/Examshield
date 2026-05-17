// Note: `ioredis` is loaded *lazily* inside connectRedis() rather than at the top of the
// module. This lets unit tests import code that depends on getRedis() without pulling
// ioredis (which isn't always installed in lightweight test environments).
import {
  REDIS_URL,
  REDIS_HOST,
  REDIS_PORT,
  REDIS_USERNAME,
  REDIS_PASSWORD,
  REDIS_ENABLED,
} from '../constants.js';

/** @type {object | null} */
let redis = null;

/**
 * Create and connect Redis client. No-op if Redis is not configured.
 * Uses REDIS_URL if set, otherwise REDIS_HOST + REDIS_PORT + optional REDIS_USERNAME / REDIS_PASSWORD.
 * @returns {Promise<object | null>}
 */
export const connectRedis = async () => {
  if (!REDIS_ENABLED) {
    console.log('⏭️  Redis disabled (no REDIS_URL or REDIS_HOST)');
    return null;
  }
  try {
    const { default: Redis } = await import('ioredis');
    const baseOptions = {
      maxRetriesPerRequest: 3,
      retryStrategy(times) {
        const delay = Math.min(times * 100, 3000);
        return delay;
      },
      lazyConnect: true,
    };

    if (REDIS_URL) {
      redis = new Redis(REDIS_URL, baseOptions);
    } else {
      redis = new Redis({
        ...baseOptions,
        host: REDIS_HOST,
        port: REDIS_PORT,
        ...(REDIS_USERNAME && { username: REDIS_USERNAME }),
        ...(REDIS_PASSWORD && { password: REDIS_PASSWORD }),
      });
    }

    redis.on('error', (err) => {
      console.error('❌ Redis client error:', err.message);
    });

    redis.on('connect', () => {
      console.log('✅ Redis connected');
    });

    await redis.ping();
    return redis;
  } catch (error) {
    console.error('❌ Redis connection error:', error.message);
    throw error;
  }
};

/**
 * Disconnect Redis client gracefully.
 * @returns {Promise<void>}
 */
export const disconnectRedis = async () => {
  if (redis) {
    try {
      await redis.quit();
      redis = null;
      console.log('✅ Redis disconnected');
    } catch (error) {
      console.error('❌ Redis disconnection error:', error.message);
      redis = null;
    }
  }
};

/**
 * Get the Redis client. Returns null if Redis is disabled or not connected.
 * @returns {Redis | null}
 */
export const getRedis = () => redis;

export default getRedis;
