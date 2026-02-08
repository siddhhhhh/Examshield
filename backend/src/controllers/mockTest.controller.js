import prisma from '../db/connection.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { logger } from '../utils/logger.js';
import { generateMockTestQuestions } from '../services/gemini.service.js';
const QUESTION_TYPES = ['multiple_choice', 'true_false', 'short_answer', 'essay', 'code'];

/**
 * POST /api/v1/mock-test/generate
 * Body: { subject, materials?, questionCount? }
 * Student only. Creates question bank, questions, exam (isMockTest), attaches questions.
 */
export const generateMockTest = asyncHandler(async (req, res) => {
  if (req.user.role !== 'student') {
    throw new ApiError(403, 'Only students can create mock tests');
  }
  const studentId = req.user.id;
  const { subject, materials, questionCount } = req.body;

  if (!subject || typeof subject !== 'string' || !subject.trim()) {
    throw new ApiError(400, 'subject is required');
  }

  const count = Math.min(Math.max(Number(questionCount) || 10, 5), 25);

  let questions;
  try {
    questions = await generateMockTestQuestions({
      subject: subject.trim(),
      materials: materials != null ? String(materials).trim() || undefined : undefined,
      questionCount: count,
    });
  } catch (err) {
    if (err.code === 'GEMINI_NOT_CONFIGURED') {
      throw new ApiError(503, 'AI service is not configured. Set GEMINI_API_KEY in environment.');
    }
    throw new ApiError(502, err.message || 'Failed to generate questions');
  }

  if (!questions.length) {
    throw new ApiError(502, 'No questions were generated. Try again.');
  }

  const now = new Date();
  const endTime = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

  const questionBank = await prisma.questionBank.create({
    data: {
      name: `Mock: ${subject.trim().slice(0, 80)}`,
      description: 'Generated mock test',
      createdById: studentId,
      isPublished: false,
    },
  });

  const createdQuestions = [];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const type = QUESTION_TYPES.includes(q.questionType) ? q.questionType : 'multiple_choice';
    const points = typeof q.points === 'number' && q.points > 0 ? q.points : 1;
    const options = (type === 'multiple_choice' || type === 'true_false') && Array.isArray(q.options)
      ? q.options
      : null;
    let correctAnswer = q.correctAnswer;
    if (correctAnswer !== undefined && correctAnswer !== null && typeof correctAnswer === 'object' && correctAnswer.value !== undefined) {
      correctAnswer = correctAnswer.value;
    }
    // Store correctAnswer as 0-based index so grading matches frontend (which sends option index)
    if ((type === 'multiple_choice' || type === 'true_false') && correctAnswer !== undefined && correctAnswer !== null) {
      if (typeof correctAnswer === 'string') {
        const s = correctAnswer.trim().toUpperCase();
        if (s.length === 1 && s >= 'A' && s <= 'Z') {
          correctAnswer = s.charCodeAt(0) - 65;
        } else if (type === 'true_false' && /^true$/i.test(s)) {
          correctAnswer = 0;
        } else if (type === 'true_false' && /^false$/i.test(s)) {
          correctAnswer = 1;
        }
      } else if (typeof correctAnswer === 'boolean') {
        correctAnswer = correctAnswer ? 0 : 1;
      } else if (typeof correctAnswer === 'number' && correctAnswer >= 1) {
        correctAnswer = correctAnswer - 1; // 1-based to 0-based
      }
    }
    const created = await prisma.questions.create({
      data: {
        questionBankId: questionBank.id,
        questionText: String(q.questionText || '').trim() || 'Question',
        questionType: type,
        difficultyLevel: typeof q.difficultyLevel === 'number' ? q.difficultyLevel : null,
        points,
        options,
        correctAnswer: correctAnswer !== undefined ? correctAnswer : null,
        metadata: {},
      },
    });
    createdQuestions.push(created);
  }

  const exam = await prisma.exam.create({
    data: {
      title: `Mock Test: ${subject.trim().slice(0, 80)}`,
      description: materials ? 'Based on your study materials' : `Practice test for ${subject.trim()}`,
      createdById: studentId,
      durationMinutes: Math.max(15, Math.min(90, questions.length * 3)),
      startTime: now,
      endTime,
      gracePeriodMinutes: 2,
      isPublished: true,
      randomizeQuestions: true,
      randomizeOptions: false, // keep option order so Gemini's A/B/C/D matches frontend index 0/1/2/3
      maxAttempts: 5,
      settings: { isMockTest: true },
    },
  });

  await prisma.examQuestion.createMany({
    data: createdQuestions.map((q, i) => ({
      examId: exam.id,
      questionId: q.id,
      orderIndex: i,
      pointsOverride: null,
    })),
  });

  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Mock test created', { requestId, userId: studentId, examId: exam.id, questionCount: createdQuestions.length });

  res.status(201).json(
    new ApiResponse(201, {
      exam: {
        id: exam.id,
        title: exam.title,
        description: exam.description,
        durationMinutes: exam.durationMinutes,
        startTime: exam.startTime,
        endTime: exam.endTime,
        questionCount: createdQuestions.length,
      },
    }, 'Mock test created')
  );
});

/**
 * GET /api/v1/mock-test/list
 * Student only. Returns exams where createdById === studentId and settings.isMockTest === true.
 */
export const listMyMockTests = asyncHandler(async (req, res) => {
  if (req.user.role !== 'student') {
    throw new ApiError(403, 'Only students can list mock tests');
  }
  const studentId = req.user.id;

  const exams = await prisma.exam.findMany({
    where: { createdById: studentId },
    orderBy: { createdAt: 'desc' },
    include: {
      _count: { select: { questions: true } },
      attempts: {
        where: { studentId, status: { in: ['submitted', 'auto_submitted', 'graded'] } },
        select: { id: true, score: true, maxScore: true, percentage: true, serverSubmitTime: true },
        orderBy: { serverSubmitTime: 'desc' },
        take: 1,
      },
    },
  });

  const list = exams
    .filter((e) => (e.settings && typeof e.settings === 'object' && e.settings.isMockTest === true))
    .map((e) => {
    const latestAttempt = e.attempts?.[0];
    return {
      id: e.id,
      title: e.title,
      description: e.description,
      durationMinutes: e.durationMinutes,
      startTime: e.startTime,
      endTime: e.endTime,
      questionCount: e._count?.questions ?? 0,
      createdAt: e.createdAt,
      latestAttempt: latestAttempt
        ? {
            id: latestAttempt.id,
            score: latestAttempt.score,
            maxScore: latestAttempt.maxScore,
            percentage: latestAttempt.percentage,
            submittedAt: latestAttempt.serverSubmitTime,
          }
        : null,
    };
  });

  res.status(200).json(new ApiResponse(200, list, 'Success'));
});
