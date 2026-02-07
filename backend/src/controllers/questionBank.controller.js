import prisma from '../db/connection.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { logger } from '../utils/logger.js';

const canAccessQuestionBank = (bank, userId, role) => {
  if (role === 'admin') return true;
  return bank.createdById === userId;
};

/** GET /api/v1/question-banks - List question banks (filter by createdById for non-admin) */
export const listQuestionBanks = asyncHandler(async (req, res) => {
  const userId = req.user?.id;
  const role = req.user?.role;
  const where = role === 'admin' ? {} : { createdById: userId };
  const banks = await prisma.questionBank.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: { createdBy: { select: { id: true, firstName: true, lastName: true, email: true } } },
  });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Question banks listed', { requestId, userId, count: banks.length });
  res.status(200).json(new ApiResponse(200, banks, 'Success'));
});

/** POST /api/v1/question-banks - Create question bank */
export const createQuestionBank = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name || typeof name !== 'string' || !name.trim()) {
    throw new ApiError(400, 'name is required');
  }
  const userId = req.user.id;
  const bank = await prisma.questionBank.create({
    data: {
      name: name.trim(),
      description: description != null ? String(description).trim() || null : null,
      createdById: userId,
    },
    include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
  });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Question bank created', { requestId, userId, resourceId: bank.id });
  res.status(201).json(new ApiResponse(201, bank, 'Question bank created'));
});

/** GET /api/v1/question-banks/:id - Get one question bank */
export const getQuestionBank = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const bank = await prisma.questionBank.findUnique({ where: { id } });
  if (!bank) throw new ApiError(404, 'Question bank not found');
  if (!canAccessQuestionBank(bank, req.user.id, req.user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  res.status(200).json(new ApiResponse(200, bank, 'Success'));
});

/** PATCH /api/v1/question-banks/:id - Update question bank (incl. isPublished) */
export const updateQuestionBank = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, description, isPublished } = req.body;
  const bank = await prisma.questionBank.findUnique({ where: { id } });
  if (!bank) throw new ApiError(404, 'Question bank not found');
  if (!canAccessQuestionBank(bank, req.user.id, req.user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  const data = {};
  if (name !== undefined) data.name = typeof name === 'string' ? name.trim() : name;
  if (description !== undefined) data.description = description == null ? null : String(description).trim() || null;
  if (typeof isPublished === 'boolean') data.isPublished = isPublished;
  const updated = await prisma.questionBank.update({
    where: { id },
    data,
    include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
  });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Question bank updated', { requestId, userId: req.user.id, resourceId: id });
  res.status(200).json(new ApiResponse(200, updated, 'Updated'));
});

/** DELETE /api/v1/question-banks/:id */
export const deleteQuestionBank = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const bank = await prisma.questionBank.findUnique({ where: { id } });
  if (!bank) throw new ApiError(404, 'Question bank not found');
  if (!canAccessQuestionBank(bank, req.user.id, req.user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  await prisma.questionBank.delete({ where: { id } });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Question bank deleted', { requestId, userId: req.user.id, resourceId: id });
  res.status(200).json(new ApiResponse(200, null, 'Deleted'));
});

/** GET /api/v1/question-banks/:id/questions - List questions in bank (optional pagination, type, difficulty) */
export const listQuestionsInBank = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { type, difficulty, page = '1', limit = '50' } = req.query;
  const bank = await prisma.questionBank.findUnique({ where: { id } });
  if (!bank) throw new ApiError(404, 'Question bank not found');
  if (!canAccessQuestionBank(bank, req.user.id, req.user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  const where = { questionBankId: id };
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
    }),
    prisma.questions.count({ where }),
  ]);
  res.status(200).json(new ApiResponse(200, { questions, total, page: pageNum, limit: limitNum }, 'Success'));
});
