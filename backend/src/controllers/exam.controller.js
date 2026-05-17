import prisma from '../db/connection.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { logger } from '../utils/logger.js';

const canAccessExam = (exam, userId, role) => {
  if (role === 'admin') return true;
  if (exam.createdById === userId) return true;
  // Mock tests: only the creating student can access
  const isMockTest = exam.settings && typeof exam.settings === 'object' && exam.settings.isMockTest === true;
  if (isMockTest && role === 'student') return false;
  // Students may read published exams only (e.g. for pre-start / exam info)
  if (role === 'student' && exam.isPublished) return true;
  return false;
};

/**
 * GET /api/v1/exams
 * - Student: returns published exams they can take (available + upcoming, with questionCount etc.)
 * - Admin/Instructor: returns exams they created (or all for admin)
 */
export const listExams = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const role = req.user.role;

  if (role === 'student') {
    const now = new Date();
    const studentId = userId;

    // Available: published, startTime <= now <= endTime, attempt limit not reached
    const availableRows = await prisma.exam.findMany({
      where: {
        isPublished: true,
        startTime: { lte: now },
        endTime: { gte: now },
      },
      include: {
        _count: {
          select: {
            attempts: {
              where: {
                studentId,
                status: { in: ['submitted', 'auto_submitted', 'graded'] },
              },
            },
            questions: true,
          },
        },
        attempts: {
          where: { studentId, status: 'in_progress' },
          select: { id: true },
          take: 1,
        },
      },
    });
    const available = availableRows
      .filter((e) => (e._count?.attempts ?? 0) < (e.maxAttempts ?? 1))
      .map(({ _count, attempts, ...e }) => {
        const byDiff = e.settings?.questionSelection === 'byDifficulty' && e.settings?.difficultyCounts;
        const qCount = byDiff
          ? (Number(e.settings.difficultyCounts.easy) || 0) +
            (Number(e.settings.difficultyCounts.medium) || 0) +
            (Number(e.settings.difficultyCounts.hard) || 0)
          : (_count?.questions ?? 0);
        return {
          ...e,
          questionCount: qCount,
          inProgressAttemptId: attempts?.[0]?.id ?? null,
          listType: 'available',
        };
      });

    // Upcoming: published, startTime > now
    const upcomingRows = await prisma.exam.findMany({
      where: {
        isPublished: true,
        startTime: { gt: now },
        endTime: { gte: now },
      },
      include: {
        _count: { select: { questions: true } },
        attempts: {
          where: {
            studentId,
            status: { in: ['submitted', 'auto_submitted', 'graded'] },
          },
          select: { id: true },
        },
      },
    });
    const upcoming = upcomingRows.map(({ attempts, _count, ...rest }) => {
      const byDiff = rest.settings?.questionSelection === 'byDifficulty' && rest.settings?.difficultyCounts;
      const qCount = byDiff
        ? (Number(rest.settings.difficultyCounts.easy) || 0) +
          (Number(rest.settings.difficultyCounts.medium) || 0) +
          (Number(rest.settings.difficultyCounts.hard) || 0)
        : (_count?.questions ?? 0);
      return {
        ...rest,
        questionCount: qCount,
        completedAttempts: attempts?.length ?? 0,
        listType: 'upcoming',
      };
    });

    // Ended: published, endTime < now (so students see them in "All Exams")
    const endedRows = await prisma.exam.findMany({
      where: {
        isPublished: true,
        endTime: { lt: now },
      },
      include: {
        _count: { select: { questions: true } },
        attempts: {
          where: {
            studentId,
            status: { in: ['submitted', 'auto_submitted', 'graded'] },
          },
          select: { id: true },
        },
      },
    });
    const ended = endedRows.map(({ attempts, _count, ...rest }) => {
      const byDiff = rest.settings?.questionSelection === 'byDifficulty' && rest.settings?.difficultyCounts;
      const qCount = byDiff
        ? (Number(rest.settings.difficultyCounts.easy) || 0) +
          (Number(rest.settings.difficultyCounts.medium) || 0) +
          (Number(rest.settings.difficultyCounts.hard) || 0)
        : (_count?.questions ?? 0);
      return {
        ...rest,
        questionCount: qCount,
        completedAttempts: attempts?.length ?? 0,
        listType: 'ended',
      };
    });

    const data = [...available, ...upcoming, ...ended];
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    return res.status(200).json(new ApiResponse(200, data, 'Success'));
  }

  const where = role === 'admin' ? {} : { createdById: userId };
  const exams = await prisma.exam.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: { createdBy: { select: { id: true, firstName: true, lastName: true, email: true } } },
  });
  res.status(200).json(new ApiResponse(200, exams, 'Success'));
});

/** POST /api/v1/exams - Create exam */
const VALID_DELIVERY_MODES = ['fixed', 'random_pool', 'adaptive'];

function normalizeAdaptiveConfig(raw) {
  if (raw == null) return undefined;
  if (typeof raw !== 'object' || Array.isArray(raw)) throw new ApiError(400, 'adaptiveConfig must be an object');
  const out = {};
  if (raw.minQuestions != null) out.minQuestions = Math.max(1, parseInt(raw.minQuestions, 10) || 5);
  if (raw.maxQuestions != null) out.maxQuestions = Math.max(1, parseInt(raw.maxQuestions, 10) || 25);
  if (raw.targetStandardError != null) out.targetStandardError = Math.max(0.01, Number(raw.targetStandardError) || 0.3);
  if (raw.startDifficulty != null) out.startDifficulty = Number(raw.startDifficulty) || 0;
  if (out.minQuestions != null && out.maxQuestions != null && out.maxQuestions < out.minQuestions) {
    throw new ApiError(400, 'adaptiveConfig.maxQuestions must be >= minQuestions');
  }
  return out;
}

export const createExam = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    durationMinutes,
    startTime,
    endTime,
    gracePeriodMinutes,
    randomizeQuestions,
    randomizeOptions,
    passingScore,
    maxAttempts,
    settings,
    deliveryMode,
    adaptiveConfig,
  } = req.body;
  if (!title || !durationMinutes || !startTime || !endTime) {
    throw new ApiError(400, 'title, durationMinutes, startTime, endTime are required');
  }
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
    throw new ApiError(400, 'Invalid startTime or endTime');
  }
  if (deliveryMode != null && !VALID_DELIVERY_MODES.includes(deliveryMode)) {
    throw new ApiError(400, `deliveryMode must be one of: ${VALID_DELIVERY_MODES.join(', ')}`);
  }
  const adaptiveCfg = normalizeAdaptiveConfig(adaptiveConfig);

  const exam = await prisma.exam.create({
    data: {
      title: String(title).trim(),
      description: description != null ? String(description).trim() || null : null,
      createdById: req.user.id,
      durationMinutes: parseInt(durationMinutes, 10),
      startTime: start,
      endTime: end,
      gracePeriodMinutes: gracePeriodMinutes != null ? parseInt(gracePeriodMinutes, 10) : 5,
      randomizeQuestions: randomizeQuestions !== false,
      randomizeOptions: randomizeOptions !== false,
      passingScore: passingScore != null ? Number(passingScore) : null,
      maxAttempts: maxAttempts != null ? parseInt(maxAttempts, 10) : 1,
      settings: settings != null ? settings : {},
      ...(deliveryMode ? { deliveryMode } : {}),
      ...(adaptiveCfg ? { adaptiveConfig: adaptiveCfg } : {}),
    },
    include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
  });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Exam created', { requestId, userId: req.user.id, resourceId: exam.id });
  res.status(201).json(new ApiResponse(201, exam, 'Exam created'));
});

/** GET /api/v1/exams/:id */
export const getExam = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const exam = await prisma.exam.findUnique({
    where: { id },
    include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
  });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (!canAccessExam(exam, req.user.id, req.user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  res.status(200).json(new ApiResponse(200, exam, 'Success'));
});

/** PATCH /api/v1/exams/:id - Update exam (incl. isPublished) */
export const updateExam = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const exam = await prisma.exam.findUnique({ where: { id } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (!canAccessExam(exam, req.user.id, req.user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  const {
    title,
    description,
    durationMinutes,
    startTime,
    endTime,
    gracePeriodMinutes,
    isPublished,
    randomizeQuestions,
    randomizeOptions,
    passingScore,
    maxAttempts,
    settings,
    deliveryMode,
    adaptiveConfig,
  } = req.body;
  const data = {};
  if (title !== undefined) data.title = String(title).trim();
  if (description !== undefined) data.description = description == null ? null : String(description).trim() || null;
  if (durationMinutes !== undefined) data.durationMinutes = parseInt(durationMinutes, 10);
  if (startTime !== undefined) data.startTime = new Date(startTime);
  if (endTime !== undefined) data.endTime = new Date(endTime);
  if (gracePeriodMinutes !== undefined) data.gracePeriodMinutes = parseInt(gracePeriodMinutes, 10);
  if (typeof randomizeQuestions === 'boolean') data.randomizeQuestions = randomizeQuestions;
  if (typeof randomizeOptions === 'boolean') data.randomizeOptions = randomizeOptions;
  if (passingScore !== undefined) data.passingScore = passingScore == null ? null : Number(passingScore);
  if (maxAttempts !== undefined) data.maxAttempts = parseInt(maxAttempts, 10);
  if (settings !== undefined) data.settings = settings;
  if (deliveryMode !== undefined) {
    if (!VALID_DELIVERY_MODES.includes(deliveryMode)) {
      throw new ApiError(400, `deliveryMode must be one of: ${VALID_DELIVERY_MODES.join(', ')}`);
    }
    data.deliveryMode = deliveryMode;
  }
  if (adaptiveConfig !== undefined) {
    const adaptiveCfg = normalizeAdaptiveConfig(adaptiveConfig);
    if (adaptiveCfg) data.adaptiveConfig = adaptiveCfg;
  }
  if (typeof isPublished === 'boolean') {
    if (isPublished) {
      const settings = data.settings ?? exam.settings ?? {};
      const byDifficulty = settings.questionSelection === 'byDifficulty' && settings.difficultyCounts;
      const totalByDifficulty = byDifficulty
        ? (Number(settings.difficultyCounts.easy) || 0) +
          (Number(settings.difficultyCounts.medium) || 0) +
          (Number(settings.difficultyCounts.hard) || 0)
        : 0;
      if (!byDifficulty || totalByDifficulty <= 0) {
        const count = await prisma.examQuestion.count({ where: { examId: id } });
        if (count === 0) throw new ApiError(400, 'Cannot publish exam with no questions');
      }
    }
    data.isPublished = isPublished;
  }
  const updated = await prisma.exam.update({
    where: { id },
    data,
    include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
  });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Exam updated', { requestId, userId: req.user.id, resourceId: id });
  res.status(200).json(new ApiResponse(200, updated, 'Updated'));
});

/** DELETE /api/v1/exams/:id */
export const deleteExam = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const exam = await prisma.exam.findUnique({ where: { id } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (!canAccessExam(exam, req.user.id, req.user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  await prisma.exam.delete({ where: { id } });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Exam deleted', { requestId, userId: req.user.id, resourceId: id });
  res.status(200).json(new ApiResponse(200, null, 'Deleted'));
});

/** POST /api/v1/exams/:examId/questions - Attach questions (body: array of { questionId, orderIndex, pointsOverride? }) */
export const attachExamQuestions = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const items = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(400, 'Body must be an array of { questionId, orderIndex, pointsOverride? }');
  }
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (!canAccessExam(exam, req.user.id, req.user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  const userId = req.user.id;
  const role = req.user.role;
  const questionIds = [...new Set(items.map((i) => i.questionId))];
  const questions = await prisma.questions.findMany({
    where: { id: { in: questionIds } },
    include: { questionBank: true },
  });
  const bankIds = [...new Set(questions.map((q) => q.questionBank.id))];
  const banks = await prisma.questionBank.findMany({
    where: { id: { in: bankIds } },
  });
  for (const bank of banks) {
    const isOwner = bank.createdById === userId;
    const canUse = role === 'admin' || isOwner || bank.isPublished === true;
    if (!canUse) {
      throw new ApiError(
        403,
        'Access denied to one or more questions. Use questions from question banks you created, or from published banks.'
      );
    }
  }
  if (questions.length !== questionIds.length) {
    const foundIds = new Set(questions.map((q) => q.id));
    const missing = questionIds.filter((id) => !foundIds.has(id));
    throw new ApiError(400, `Questions not found: ${missing.join(', ')}`);
  }
  await prisma.examQuestion.deleteMany({ where: { examId } });
  const created = await prisma.$transaction(
    items.map((item, idx) => {
      const orderIndex = item.orderIndex != null ? item.orderIndex : idx;
      const pointsOverride = item.pointsOverride != null ? Number(item.pointsOverride) : null;
      return prisma.examQuestion.create({
        data: {
          examId,
          questionId: item.questionId,
          orderIndex,
          pointsOverride,
        },
      });
    })
  );
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Exam questions attached', { requestId, userId, examId, count: created.length });
  res.status(201).json(new ApiResponse(201, created, 'Questions attached'));
});

/** GET /api/v1/exams/:examId/questions - List exam questions (no correctAnswer for students; with for instructors) */
export const listExamQuestions = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  const isInstructor = ['admin', 'instructor'].includes(req.user.role);
  const canAccess = canAccessExam(exam, req.user.id, req.user.role);
  if (!canAccess && req.user.role !== 'student') {
    throw new ApiError(403, 'Forbidden');
  }
  if (exam.settings?.questionSelection === 'byDifficulty') {
    return res.status(200).json(new ApiResponse(200, [], 'Questions are selected by difficulty per attempt'));
  }
  const examQuestions = await prisma.examQuestion.findMany({
    where: { examId },
    orderBy: { orderIndex: 'asc' },
    include: {
      question: true,
    },
  });
  const list = examQuestions.map((eq) => {
    const q = eq.question;
    const questionPayload = q
      ? {
          id: q.id,
          questionBankId: q.questionBankId,
          questionText: q.questionText,
          questionType: q.questionType,
          difficultyLevel: q.difficultyLevel,
          points: eq.pointsOverride != null ? eq.pointsOverride : q.points,
          options: q.options,
          metadata: q.metadata,
          ...(isInstructor ? { correctAnswer: q.correctAnswer } : {}),
        }
      : null;
    return {
      id: eq.id,
      examId: eq.examId,
      questionId: eq.questionId,
      orderIndex: eq.orderIndex,
      pointsOverride: eq.pointsOverride,
      question: questionPayload,
    };
  });
  res.status(200).json(new ApiResponse(200, list, 'Success'));
});

/**
 * POST /api/v1/exams/:examId/calibrate
 * Fit IRT (a, b) parameters from all completed attempts and write to QuestionStatistics.
 * Intended to be run after a sizeable cohort has finished the exam; can be re-run as new
 * attempts come in. Instructor/admin only.
 */
export const calibrateExamEndpoint = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (!canAccessExam(exam, req.user.id, req.user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  const { calibrateExam } = await import('../services/irtCalibration.service.js');
  const minResponses = req.body?.minResponses != null ? parseInt(req.body.minResponses, 10) : 10;
  const result = await calibrateExam(examId, { minResponses: Math.max(2, minResponses) });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Exam calibrated', { requestId, userId: req.user.id, resourceId: examId, calibrated: result.calibrated, skipped: result.skipped });
  res.status(200).json(new ApiResponse(200, result, `Calibrated ${result.calibrated} item(s); skipped ${result.skipped}`));
});
