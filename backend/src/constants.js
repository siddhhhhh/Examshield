export const PORT = process.env.PORT || 3000;
export const NODE_ENV = process.env.NODE_ENV || 'development';

// Redis (use REDIS_URL or REDIS_HOST + optional REDIS_USERNAME / REDIS_PASSWORD)
export const REDIS_URL = process.env.REDIS_URL || '';
export const REDIS_HOST = process.env.REDIS_HOST || 'localhost';
export const REDIS_PORT = Number(process.env.REDIS_PORT) || 6379;
export const REDIS_USERNAME = process.env.REDIS_USERNAME || '';
export const REDIS_PASSWORD = process.env.REDIS_PASSWORD || '';
export const REDIS_ENABLED = Boolean(
  REDIS_URL || process.env.REDIS_HOST
);
export const CACHE_TTL_SECONDS = Number(process.env.CACHE_TTL_SECONDS) || 300; // 5 min default

// Part 2: Attempt cache TTLs (seconds)
export const CACHE_ATTEMPT_QUESTIONS_TTL = Number(process.env.CACHE_ATTEMPT_QUESTIONS_TTL) || 120;
export const CACHE_ATTEMPT_TIME_TTL = Number(process.env.CACHE_ATTEMPT_TIME_TTL) || 10;
export const CACHE_IN_PROGRESS_ATTEMPT_TTL = Number(process.env.CACHE_IN_PROGRESS_ATTEMPT_TTL) || 60;

// Integrity
export const RESUME_COUNT_VIOLATION_THRESHOLD = Number(process.env.RESUME_COUNT_VIOLATION_THRESHOLD) || 10;
export const SYNC_QUEUE_MAX_RETRIES = Number(process.env.SYNC_QUEUE_MAX_RETRIES) || 5;

// Rate limiting (Part 2)
export const RATE_LIMIT_ANSWER_WINDOW_SEC = Number(process.env.RATE_LIMIT_ANSWER_WINDOW_SEC) || 60;
export const RATE_LIMIT_ANSWER_MAX = Number(process.env.RATE_LIMIT_ANSWER_MAX) || 120;

// Heartbeat (Part 2) - TTL for last_seen:attemptId
export const HEARTBEAT_TTL_SEC = Number(process.env.HEARTBEAT_TTL_SEC) || 7200; // 2 hours

// API Routes
export const API_PREFIX = '/api/v1';

// Error Messages
export const ERROR_MESSAGES = {
  NOT_FOUND: 'Resource not found',
  UNAUTHORIZED: 'Unauthorized access',
  FORBIDDEN: 'Forbidden',
  INTERNAL_ERROR: 'Internal server error',
  VALIDATION_ERROR: 'Validation error',
};

// Success Messages
export const SUCCESS_MESSAGES = {
  CREATED: 'Resource created successfully',
  UPDATED: 'Resource updated successfully',
  DELETED: 'Resource deleted successfully',
};
