import { body } from 'express-validator';

const QUESTION_TYPES = ['multiple_choice', 'true_false', 'short_answer', 'essay', 'code'];

export const generateQuestionsBody = [
  body('topic').trim().notEmpty().withMessage('topic is required').isString(),
  body('subject').optional().trim().isString(),
  body('count').optional().isInt({ min: 1, max: 20 }).withMessage('count must be 1-20').toInt(),
  body('questionType').optional().isIn(QUESTION_TYPES).withMessage(`questionType must be one of: ${QUESTION_TYPES.join(', ')}`),
  body('difficultyLevel').optional().isInt({ min: 1, max: 5 }).withMessage('difficultyLevel must be 1-5').toInt(),
];

export const generateExamOutlineBody = [
  body('title').optional().trim().isString(),
  body('topic').optional().trim().isString(),
  body('questionCount').optional().isInt({ min: 1, max: 50 }).withMessage('questionCount must be 1-50').toInt(),
  body('mixOfTypes').optional().isArray().withMessage('mixOfTypes must be an array'),
  body('mixOfTypes.*').optional().isIn(QUESTION_TYPES).withMessage(`each type must be one of: ${QUESTION_TYPES.join(', ')}`),
];

export const chatBody = [
  body('prompt').trim().notEmpty().withMessage('prompt is required').isString().isLength({ max: 4000 }).withMessage('prompt must be at most 4000 characters'),
];
