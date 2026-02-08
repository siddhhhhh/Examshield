import { body, param, query } from 'express-validator';

export const startAttemptParams = [
  param('examId').isUUID().withMessage('examId must be a valid UUID'),
];

export const attemptIdParam = [
  param('attemptId').isUUID().withMessage('attemptId must be a valid UUID'),
];

export const inProgressQuery = [
  query('examId').isUUID().withMessage('examId must be a valid UUID'),
];

export const saveCheckpointBody = [
  body('checkpointData').optional().isObject().withMessage('checkpointData must be an object'),
];

export const connectionEventBody = [
  body('eventType').isIn(['disconnect', 'reconnect']).withMessage('eventType must be disconnect or reconnect'),
  body('clientTimestamp').optional().isISO8601().withMessage('clientTimestamp must be ISO 8601 date'),
];

export const saveAnswerBody = [
  body('attemptId').optional().isUUID().withMessage('attemptId must be a valid UUID'),
  body('questionId').isUUID().withMessage('questionId must be a valid UUID'),
  body('version').isInt({ min: 1 }).withMessage('version must be a positive integer'),
  body('answerText').optional().isString().withMessage('answerText must be a string'),
  body('answerData').optional(),
  body('clientTimestamp').optional().isISO8601().withMessage('clientTimestamp must be ISO 8601 date'),
];

/** For legacy POST /answers where attemptId must be in body */
export const saveAnswerBodyLegacy = [
  body('attemptId').isUUID().withMessage('attemptId must be a valid UUID'),
  body('questionId').isUUID().withMessage('questionId must be a valid UUID'),
  body('version').isInt({ min: 1 }).withMessage('version must be a positive integer'),
  body('answerText').optional().isString(),
  body('answerData').optional(),
  body('clientTimestamp').optional().isISO8601(),
];

export const batchSyncBody = [
  body('answers').isArray({ min: 1 }).withMessage('answers must be a non-empty array'),
  body('answers.*.questionId').isUUID().withMessage('each answer must have a valid questionId'),
  body('answers.*.version').isInt({ min: 1 }).withMessage('each answer must have version >= 1'),
  body('answers.*.answerText').optional().isString(),
  body('answers.*.answerData').optional(),
  body('answers.*.clientTimestamp').optional().isISO8601(),
];

export const examIdParam = [
  param('examId').isUUID().withMessage('examId must be a valid UUID'),
];

export const violationIdParam = [
  param('id').isUUID().withMessage('id must be a valid UUID'),
];

export const reviewViolationBody = [
  body('reviewed').optional().isBoolean(),
  body('actionTaken').optional().isString().trim().isLength({ max: 500 }),
  body('notes').optional().isString().trim().isLength({ max: 2000 }),
];

export const postAuditLogBody = [
  body('eventType').isString().notEmpty().withMessage('eventType is required'),
  body('eventData').optional(),
  body('clientTimestamp').optional().isISO8601().withMessage('clientTimestamp must be ISO 8601 date'),
];