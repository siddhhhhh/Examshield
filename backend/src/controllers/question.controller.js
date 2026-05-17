import prisma from '../db/connection.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { logger } from '../utils/logger.js';

const QUESTION_TYPES = ['multiple_choice', 'true_false', 'short_answer', 'essay', 'code'];

const canAccessQuestionBank = (bank, userId, role) => {
  if (role === 'admin') return true;
  return bank.createdById === userId;
};

const getBankForQuestion = async (questionId) => {
  const q = await prisma.questions.findUnique({
    where: { id: questionId },
    include: { questionBank: true },
  });
  return q?.questionBank;
};

/** GET /api/v1/questions - List questions (optional questionBankId, type, difficulty) */
export const listQuestions = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const role = req.user.role;
  const { questionBankId, type, difficulty, page = '1', limit = '50' } = req.query;
  const where = {};
  if (questionBankId) {
    const bank = await prisma.questionBank.findUnique({ where: { id: questionBankId } });
    if (!bank) throw new ApiError(404, 'Question bank not found');
    if (!canAccessQuestionBank(bank, userId, role)) throw new ApiError(403, 'Forbidden');
    where.questionBankId = questionBankId;
  } else {
    const banks = await prisma.questionBank.findMany({
      where: role === 'admin' ? {} : { createdById: userId },
      select: { id: true },
    });
    where.questionBankId = { in: banks.map((b) => b.id) };
  }
  if (type) where.questionType = type;
  if (difficulty != null && difficulty !== '') where.difficultyLevel = parseInt(difficulty, 10);
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const skip = (pageNum - 1) * limitNum;
  const [questions, total] = await Promise.all([
    prisma.questions.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limitNum,
      include: { questionBank: { select: { id: true, name: true } } },
    }),
    prisma.questions.count({ where }),
  ]);
  res.status(200).json(new ApiResponse(200, { questions, total, page: pageNum, limit: limitNum }, 'Success'));
});

// Normalize a rubric payload to an array of {criterion, description, maxPoints} or throw 400.
function normalizeRubric(raw) {
  if (raw == null) return null;
  if (!Array.isArray(raw)) throw new ApiError(400, 'rubric must be an array');
  return raw.map((c, i) => {
    if (!c || typeof c !== 'object') throw new ApiError(400, `rubric[${i}] must be an object`);
    const criterion = String(c.criterion || '').trim();
    const description = String(c.description || '').trim();
    const maxPoints = Number(c.maxPoints);
    if (!criterion) throw new ApiError(400, `rubric[${i}].criterion is required`);
    if (!Number.isFinite(maxPoints) || maxPoints < 0) throw new ApiError(400, `rubric[${i}].maxPoints must be a non-negative number`);
    return { criterion, description, maxPoints };
  });
}

/** POST /api/v1/questions - Create question */
export const createQuestion = asyncHandler(async (req, res) => {
  const { questionBankId, questionText, questionType, difficultyLevel, points, options, correctAnswer, metadata, rubric } = req.body;
  if (!questionBankId || !questionText || !questionType) {
    throw new ApiError(400, 'questionBankId, questionText, and questionType are required');
  }
  if (!QUESTION_TYPES.includes(questionType)) {
    throw new ApiError(400, 'Invalid questionType');
  }
  const bank = await prisma.questionBank.findUnique({ where: { id: questionBankId } });
  if (!bank) throw new ApiError(404, 'Question bank not found');
  if (!canAccessQuestionBank(bank, req.user.id, req.user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  const pointsVal = points != null ? Number(points) : 1;
  const normalizedRubric = rubric === undefined ? undefined : normalizeRubric(rubric);
  const data = {
    questionBankId,
    questionText: String(questionText).trim(),
    questionType,
    difficultyLevel: difficultyLevel != null ? parseInt(difficultyLevel, 10) : null,
    points: pointsVal >= 0 ? pointsVal : 1,
    options: options != null ? options : undefined,
    correctAnswer: correctAnswer != null ? correctAnswer : undefined,
    metadata: metadata != null ? metadata : undefined,
    rubric: normalizedRubric === undefined ? undefined : normalizedRubric,
  };
  const question = await prisma.questions.create({
    data,
    include: { questionBank: { select: { id: true, name: true } } },
  });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Question created', { requestId, userId: req.user.id, resourceId: question.id });
  res.status(201).json(new ApiResponse(201, question, 'Question created'));
});

/** GET /api/v1/questions/:id */
export const getQuestion = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const question = await prisma.questions.findUnique({
    where: { id },
    include: { questionBank: true },
  });
  if (!question) throw new ApiError(404, 'Question not found');
  const bank = question.questionBank;
  if (!canAccessQuestionBank(bank, req.user.id, req.user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  res.status(200).json(new ApiResponse(200, question, 'Success'));
});

/** PATCH /api/v1/questions/:id */
export const updateQuestion = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const bank = await getBankForQuestion(id);
  if (!bank) throw new ApiError(404, 'Question not found');
  if (!canAccessQuestionBank(bank, req.user.id, req.user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  const { questionText, questionType, difficultyLevel, points, options, correctAnswer, metadata, rubric } = req.body;
  const data = {};
  if (questionText !== undefined) data.questionText = String(questionText).trim();
  if (questionType !== undefined) {
    if (!QUESTION_TYPES.includes(questionType)) throw new ApiError(400, 'Invalid questionType');
    data.questionType = questionType;
  }
  if (difficultyLevel !== undefined) data.difficultyLevel = difficultyLevel == null ? null : parseInt(difficultyLevel, 10);
  if (points !== undefined) data.points = Math.max(0, Number(points));
  if (options !== undefined) data.options = options;
  if (correctAnswer !== undefined) data.correctAnswer = correctAnswer;
  if (metadata !== undefined) data.metadata = metadata;
  if (rubric !== undefined) data.rubric = rubric === null ? null : normalizeRubric(rubric);
  const updated = await prisma.questions.update({
    where: { id },
    data,
    include: { questionBank: { select: { id: true, name: true } } },
  });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Question updated', { requestId, userId: req.user.id, resourceId: id });
  res.status(200).json(new ApiResponse(200, updated, 'Updated'));
});

/** DELETE /api/v1/questions/:id */
export const deleteQuestion = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const bank = await getBankForQuestion(id);
  if (!bank) throw new ApiError(404, 'Question not found');
  if (!canAccessQuestionBank(bank, req.user.id, req.user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  await prisma.questions.delete({ where: { id } });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Question deleted', { requestId, userId: req.user.id, resourceId: id });
  res.status(200).json(new ApiResponse(200, null, 'Deleted'));
});
