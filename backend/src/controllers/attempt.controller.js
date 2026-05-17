import crypto from "crypto";
import prisma from "../db/connection.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { appendAuditLog } from "../services/audit.service.js";
import { cacheKey, cacheGet, cacheSet, setHeartbeat, invalidateAttemptCaches } from "../utils/cache.js";
import { checkResumeCount } from "../services/integrity.service.js";
import { publishAttemptUpdate, publishConnectionEvent } from "../realtime/publisher.js";
import { estimateAbility, selectNextItem, shouldStop, resolveAdaptiveConfig } from "../services/irt.service.js";
import { normalizeObjectiveAnswer, shuffledOptionOrder } from "../services/grading.service.js";
import {
  CACHE_IN_PROGRESS_ATTEMPT_TTL,
  CACHE_ATTEMPT_QUESTIONS_TTL,
  CACHE_ATTEMPT_TIME_TTL,
  RESUME_COUNT_VIOLATION_THRESHOLD,
} from "../constants.js";

function getClientMeta(req) {
  return {
    ipAddress: req.ip || req.connection?.remoteAddress || null,
    userAgent: req.get?.("user-agent") || null,
  };
}

/**
 * Same logic as DB is_exam_active: exam exists, published, in window (with grace + accommodation), under maxAttempts.
 * Returns { active, reason } so we can return a clear error when not active.
 */
async function isExamActive(prisma, examId, studentId) {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
  });
  if (!exam) return { active: false, reason: "Exam not found" };
  if (!exam.isPublished) return { active: false, reason: "Exam is not published. PATCH the exam with { \"isPublished\": true } (after attaching questions)." };

  const examStart = new Date(exam.startTime);
  const examEnd = new Date(exam.endTime);
  const graceMs = (exam.gracePeriodMinutes ?? 0) * 60 * 1000;
  let effectiveEnd = new Date(examEnd.getTime() + graceMs);

  const accommodation = await prisma.accommodationRequest.findFirst({
    where: { examId, studentId, status: "approved" },
  });
  if (accommodation?.timeExtensionMinutes > 0) {
    effectiveEnd = new Date(
      effectiveEnd.getTime() + accommodation.timeExtensionMinutes * 60 * 1000
    );
  }

  const now = new Date();
  if (now < examStart) {
    return { active: false, reason: `Exam opens at ${examStart.toISOString()}. Current time is ${now.toISOString()}. Update exam startTime/endTime if needed.` };
  }
  if (now > effectiveEnd) {
    return { active: false, reason: `Exam closed at ${effectiveEnd.toISOString()} (endTime + grace + accommodation). Current time is ${now.toISOString()}. Update exam endTime for next time.` };
  }

  const completedCount = await prisma.examAttempt.count({
    where: {
      examId,
      studentId,
      status: { in: ["submitted", "auto_submitted", "graded"] },
    },
  });
  const maxAttempts = exam.maxAttempts ?? 1;
  if (completedCount >= maxAttempts) {
    return { active: false, reason: `Max attempts (${maxAttempts}) already used for this exam.` };
  }

  return { active: true };
}

/**
 * Compute attempt end time in ms (serverStartTime + allocated + extensions + grace).
 * Single source of truth for "when does this attempt end?" so remaining time and auto-submit match.
 */
function getAttemptEndTimeMs(attempt, graceMinutes = 0) {
  const startMs = attempt.serverStartTime instanceof Date
    ? attempt.serverStartTime.getTime()
    : new Date(attempt.serverStartTime).getTime();
  const totalMinutes = (attempt.allocatedDurationMinutes ?? 0) + (attempt.timeExtensionsMinutes ?? 0) + (graceMinutes ?? 0);
  return startMs + totalMinutes * 60 * 1000;
}

/**
 * GET attempt by ID (owner student or instructor/admin for the exam)
 */
export const getAttempt = asyncHandler(async (req, res) => {
  const { attemptId } = req.params;
  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
    include: {
      exam: { select: { id: true, title: true, durationMinutes: true, startTime: true, endTime: true, createdById: true } },
      student: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  });
  if (!attempt) {
    throw new ApiError(404, "Attempt not found");
  }
  const isOwner = attempt.studentId === req.user.id;
  const isInstructor = ["admin", "instructor"].includes(req.user.role) && attempt.exam && attempt.exam.createdById === req.user.id;
  if (!isOwner && !(req.user.role === "admin") && !isInstructor) {
    throw new ApiError(403, "Forbidden");
  }
  res.status(200).json(new ApiResponse(200, attempt, "Success"));
});

/**
 * START EXAM ATTEMPT
 */
export const startAttempt = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const studentId = req.user.id;

  const { active, reason } = await isExamActive(prisma, examId, studentId);
  if (!active) {
    throw new ApiError(403, reason || "Exam is not active");
  }

  const existingAttempt = await prisma.examAttempt.findFirst({
    where: { examId, studentId, status: "in_progress" },
  });
  if (existingAttempt) {
    throw new ApiError(400, "Exam attempt already in progress");
  }

  const exam = await prisma.exam.findUnique({
    where: { id: examId },
  });
  if (!exam) {
    throw new ApiError(404, "Exam not found");
  }

  let timeExtensionsMinutes = 0;
  const accommodation = await prisma.accommodationRequest.findFirst({
    where: {
      examId,
      studentId,
      status: "approved",
    },
  });
  if (accommodation?.timeExtensionMinutes) {
    timeExtensionsMinutes = accommodation.timeExtensionMinutes;
  }

  const serverTime = req.serverTime || new Date();

  const existingCount = await prisma.examAttempt.count({
    where: { examId, studentId },
  });
  const attemptNumber = existingCount + 1;

  const attempt = await prisma.examAttempt.create({
    data: {
      examId,
      studentId,
      attemptNumber,
      status: "in_progress",
      serverStartTime: serverTime,
      allocatedDurationMinutes: exam.durationMinutes,
      timeExtensionsMinutes,
    },
  });

  const meta = getClientMeta(req);
  await appendAuditLog({
    attemptId: attempt.id,
    eventType: "session_start",
    eventData: { message: "Exam started", examId },
    serverTimestamp: serverTime,
    ...meta,
  });

  const withExam = await prisma.examAttempt.findUnique({
    where: { id: attempt.id },
    include: { exam: { select: { id: true, title: true, durationMinutes: true, startTime: true, endTime: true } } },
  });

  res.status(201).json(
    new ApiResponse(201, withExam ?? attempt, "Exam attempt started successfully")
  );
});

/**
 * SUBMIT EXAM ATTEMPT
 */
export const submitAttempt = asyncHandler(async (req, res) => {
  const { attemptId } = req.params;
  const attempt = req.attempt; // from attemptOwnership middleware
  const serverTime = req.serverTime || new Date();

  if (attempt.status !== "in_progress") {
    throw new ApiError(400, "Invalid or inactive exam attempt");
  }

  await prisma.examAttempt.update({
    where: { id: attemptId },
    data: {
      status: "submitted",
      serverSubmitTime: serverTime,
    },
  });

  const meta = getClientMeta(req);
  await appendAuditLog({
    attemptId,
    eventType: "submit",
    eventData: { message: "Exam submitted" },
    serverTimestamp: serverTime,
    ...meta,
  });

  await invalidateAttemptCaches(attemptId, attempt.examId, attempt.studentId);

  // Realtime fan-out for instructor dashboards.
  publishAttemptUpdate({
    attemptId,
    examId: attempt.examId,
    studentId: attempt.studentId,
    status: 'submitted',
  });

  // Auto-grade the attempt immediately after submission (async, don't wait)
  import('../services/grading.service.js').then(({ autoGradeAttemptService }) => {
    return autoGradeAttemptService(attemptId);
  }).catch((err) => {
    logger.error('Auto-grading failed after submission', { attemptId, error: err.message });
  });

  res.json(new ApiResponse(200, null, "Exam submitted successfully"));
});

/**
 * GET IN-PROGRESS ATTEMPT (resume)
 */
export const getInProgressAttempt = asyncHandler(async (req, res) => {
  const examId = req.query.examId;
  const studentId = req.user.id;
  if (!examId) {
    throw new ApiError(400, "examId query is required");
  }

  const cacheKeyInProgress = cacheKey("in_progress_attempt", `${studentId}:${examId}`);
  const cached = await cacheGet(cacheKeyInProgress);
  if (cached?.attemptId) {
    const attempt = await prisma.examAttempt.findUnique({
      where: { id: cached.attemptId },
      include: { exam: true },
    });
    if (attempt?.status === "in_progress") {
      const serverTime = new Date();
      const graceMinutes = attempt.exam?.gracePeriodMinutes ?? 0;
      const endMs = getAttemptEndTimeMs(attempt, graceMinutes);
      const remainingSeconds = Math.max(0, Math.floor((endMs - serverTime.getTime()) / 1000));
      return res.json(
        new ApiResponse(200, {
          attempt,
          checkpoint: {
            lastCheckpointTime: attempt.lastCheckpointTime,
            checkpointData: attempt.checkpointData,
          },
          remainingSeconds,
          serverTime: serverTime.toISOString(),
        }, "In-progress attempt found")
      );
    }
  }

  const attempt = await prisma.examAttempt.findFirst({
    where: { examId, studentId, status: "in_progress" },
    include: { exam: true },
  });

  if (!attempt) {
    return res.json(new ApiResponse(200, null, "No in-progress attempt"));
  }

  await cacheSet(cacheKeyInProgress, { attemptId: attempt.id }, CACHE_IN_PROGRESS_ATTEMPT_TTL);

  const serverTime = new Date();
  const graceMinutes = attempt.exam?.gracePeriodMinutes ?? 0;
  const endMs = getAttemptEndTimeMs(attempt, graceMinutes);
  const remainingSeconds = Math.max(0, Math.floor((endMs - serverTime.getTime()) / 1000));

  res.json(
    new ApiResponse(200, {
      attempt,
      checkpoint: {
        lastCheckpointTime: attempt.lastCheckpointTime,
        checkpointData: attempt.checkpointData,
      },
      remainingSeconds,
      serverTime: serverTime.toISOString(),
    }, "In-progress attempt found")
  );
});

/**
 * GET ATTEMPT STATUS
 */
export const getAttemptStatus = asyncHandler(async (req, res) => {
  const attempt = req.attempt;
  const summary = await prisma.studentAnswer.groupBy({
    by: ["attemptId"],
    where: { attemptId: attempt.id },
    _count: { id: true },
  });
  const answerCount = summary[0]?._count?.id ?? 0;
  res.json(
    new ApiResponse(200, {
      ...attempt,
      answerCount,
    }, "Attempt status")
  );
});

/**
 * GET CHECKPOINT
 */
export const getCheckpoint = asyncHandler(async (req, res) => {
  const attempt = req.attempt;
  if (attempt.status !== "in_progress") {
    throw new ApiError(400, "Attempt is not in progress");
  }
  if (attempt.studentId !== req.user.id) {
    throw new ApiError(403, "Not your attempt");
  }
  res.json(
    new ApiResponse(200, {
      lastCheckpointTime: attempt.lastCheckpointTime,
      checkpointData: attempt.checkpointData ?? {},
    }, "Checkpoint")
  );
});

/**
 * SAVE CHECKPOINT
 */
export const saveCheckpoint = asyncHandler(async (req, res) => {
  const attempt = req.attempt;
  const { checkpointData } = req.body || {};
  if (attempt.status !== "in_progress") {
    throw new ApiError(400, "Attempt is not in progress");
  }
  if (attempt.studentId !== req.user.id) {
    throw new ApiError(403, "Not your attempt");
  }

  const now = new Date();
  await prisma.examAttempt.update({
    where: { id: attempt.id },
    data: {
      lastCheckpointTime: now,
      checkpointData: checkpointData ?? {},
    },
  });

  const meta = getClientMeta(req);
  await appendAuditLog({
    attemptId: attempt.id,
    eventType: "checkpoint_save",
    eventData: { checkpointData: checkpointData ?? {} },
    serverTimestamp: now,
    ...meta,
  });

  await checkResumeCount(attempt.id, RESUME_COUNT_VIOLATION_THRESHOLD);
  await setHeartbeat(attempt.id);

  res.json(new ApiResponse(200, { lastCheckpointTime: now }, "Checkpoint saved"));
});

/** Deterministic shuffle: sort by hash(seed + itemId). Returns new array. */
function seededShuffle(items, seed) {
  const seedHex = crypto.createHash("sha256").update(seed).digest("hex");
  const withKey = items.map((item) => ({
    item,
    k: crypto.createHash("sha256").update(seedHex + item.id).digest("hex"),
  }));
  withKey.sort((a, b) => (a.k < b.k ? -1 : 1));
  return withKey.map((x) => x.item);
}

/** Deterministic order: seed from attemptId + examId, then sort by hash(seed + questionId). */
function deterministicQuestionOrder(attemptId, examId, examQuestions, randomizeOptions) {
  const seed = crypto.createHash("sha256").update(attemptId + examId).digest("hex");
  const withSortKey = examQuestions.map((eq) => {
    const h = crypto.createHash("sha256").update(seed + eq.question.id).digest("hex");
    return { ...eq, _sortKey: h };
  });
  withSortKey.sort((a, b) => (a._sortKey < b._sortKey ? -1 : 1));
  return withSortKey.map(({ question, orderIndex, pointsOverride, _sortKey, ...rest }) => {
    let q = { ...question };
    if (!randomizeOptions || !q.options) {
      return { ...rest, question: q, orderIndex, pointsOverride };
    }
    const optSeed = crypto.createHash("sha256").update(seed + q.id + "opts").digest("hex");
    const options = Array.isArray(q.options) ? [...q.options] : Object.entries(q.options || {});
    const withKey = options.map((o, i) => ({
      v: o,
      k: crypto.createHash("sha256").update(optSeed + String(i)).digest("hex"),
    }));
    withKey.sort((a, b) => (a.k < b.k ? -1 : 1));
    const shuffled = Array.isArray(q.options)
      ? withKey.map((x) => x.v)
      : Object.fromEntries(withKey.map((x) => x.v));
    q = { ...q, options: shuffled };
    return { ...rest, question: q, orderIndex, pointsOverride };
  });
}

/**
 * GET QUESTIONS FOR ATTEMPT (deterministic, no correctAnswer).
 * When exam uses byDifficulty selection, questions are chosen from the bank per attempt
 * with seed-based selection so difficulty distribution is constant but order/set vary by attempt.
 */
export const getQuestionsForAttempt = asyncHandler(async (req, res) => {
  const attempt = req.attempt;
  if (attempt.status !== "in_progress" && attempt.status !== "submitted" && attempt.status !== "auto_submitted" && attempt.status !== "graded") {
    throw new ApiError(400, "Attempt not started or invalid");
  }

  const cacheKeyQuestions = cacheKey("attempt_questions", attempt.id);
  const cached = await cacheGet(cacheKeyQuestions);
  if (cached && Array.isArray(cached)) {
    return res.json(new ApiResponse(200, cached, "Questions (cached)"));
  }

  const exam = await prisma.exam.findUnique({
    where: { id: attempt.examId },
  });
  if (!exam) throw new ApiError(404, "Exam not found");
  const randomizeQuestions = exam?.randomizeQuestions ?? true;
  const randomizeOptions = exam?.randomizeOptions ?? true;

  let ordered;

  if (exam.settings?.questionSelection === "byDifficulty") {
    const questionBankId = exam.settings.questionBankId;
    const counts = exam.settings.difficultyCounts || {};
    const wantEasy = Math.max(0, Number(counts.easy) || 0);
    const wantMedium = Math.max(0, Number(counts.medium) || 0);
    const wantHard = Math.max(0, Number(counts.hard) || 0);
    if (!questionBankId) {
      throw new ApiError(400, "Exam is configured for by-difficulty selection but no question bank is set");
    }
    const pool = await prisma.questions.findMany({
      where: { questionBankId },
      orderBy: { id: "asc" },
    });
    if (pool.length === 0) {
      throw new ApiError(400, "Question bank is empty. Please add questions before taking the exam.");
    }
    const seedBase = attempt.id + attempt.examId;
    const dlToKey = (dl) => (dl == null || dl === 2 ? "medium" : dl <= 1 ? "easy" : "hard");
    const byLevel = { easy: [], medium: [], hard: [] };
    for (const q of pool) {
      if (!q || !q.id) continue; // Skip malformed questions
      const key = dlToKey(q.difficultyLevel);
      byLevel[key].push(q);
    }
    // Validate that we have enough questions for each difficulty level
    const totalRequested = wantEasy + wantMedium + wantHard;
    const totalAvailable = byLevel.easy.length + byLevel.medium.length + byLevel.hard.length;
    if (totalAvailable < totalRequested) {
      throw new ApiError(
        400,
        `Not enough questions in question bank. Requested: ${totalRequested} total (easy: ${wantEasy}, medium: ${wantMedium}, hard: ${wantHard}), but only ${totalAvailable} available.`
      );
    }
    const selected = [
      ...seededShuffle(byLevel.easy, seedBase + "easy").slice(0, wantEasy),
      ...seededShuffle(byLevel.medium, seedBase + "medium").slice(0, wantMedium),
      ...seededShuffle(byLevel.hard, seedBase + "hard").slice(0, wantHard),
    ];
    const examQuestionsLike = selected.map((q, i) => ({
      id: `byDiff-${q.id}`,
      questionId: q.id,
      orderIndex: i,
      pointsOverride: null,
      question: q,
    }));
    ordered = randomizeQuestions
      ? deterministicQuestionOrder(attempt.id, attempt.examId, examQuestionsLike, randomizeOptions)
      : examQuestionsLike.map((eq) => ({
          question: eq.question,
          orderIndex: eq.orderIndex,
          pointsOverride: eq.pointsOverride,
        }));
  } else {
    const examQuestions = await prisma.examQuestion.findMany({
      where: { examId: attempt.examId },
      include: { question: true },
      orderBy: { orderIndex: "asc" },
    });
    if (examQuestions.length === 0) {
      throw new ApiError(400, "No questions attached to this exam. Please add questions before allowing students to take the exam.");
    }
    ordered = randomizeQuestions
      ? deterministicQuestionOrder(attempt.id, attempt.examId, examQuestions, randomizeOptions)
      : examQuestions.map((eq) => ({
          question: eq.question,
          orderIndex: eq.orderIndex,
          pointsOverride: eq.pointsOverride,
        }));
  }

  const safe = ordered.map(({ question, ...rest }) => {
    const { correctAnswer, ...qSafe } = question;
    return { ...rest, question: qSafe };
  });

  await cacheSet(cacheKeyQuestions, safe, CACHE_ATTEMPT_QUESTIONS_TTL);

  res.json(new ApiResponse(200, safe, "Questions"));
});

/**
 * GET REMAINING TIME
 */
export const getRemainingTime = asyncHandler(async (req, res) => {
  const attempt = req.attempt;
  if (attempt.status !== "in_progress") {
    throw new ApiError(400, "Attempt is not in progress");
  }

  const cacheKeyTime = cacheKey("attempt_time", attempt.id);
  const cached = await cacheGet(cacheKeyTime);
  if (cached?.remainingSeconds !== undefined && cached?.expiresAt) {
    const expiresAt = new Date(cached.expiresAt);
    if (expiresAt > new Date()) {
      return res.json(new ApiResponse(200, { ...cached, serverTime: new Date().toISOString() }, "Time (cached)"));
    }
  }

  const exam = await prisma.exam.findUnique({ where: { id: attempt.examId } });
  const graceMinutes = exam?.gracePeriodMinutes ?? 0;
  const endMs = getAttemptEndTimeMs(attempt, graceMinutes);
  const now = new Date();
  let remainingSeconds = Math.max(0, Math.floor((endMs - now.getTime()) / 1000));

  if (remainingSeconds <= 0) {
    await prisma.examAttempt.update({
      where: { id: attempt.id },
      data: { status: "auto_submitted", serverSubmitTime: now },
    });
    const meta = getClientMeta(req);
    await appendAuditLog({
      attemptId: attempt.id,
      eventType: "submit",
      eventData: { message: "Auto-submitted (time up)" },
      serverTimestamp: now,
      ...meta,
    });
    await invalidateAttemptCaches(attempt.id, attempt.examId, attempt.studentId);

    // Realtime fan-out for instructor dashboards.
    publishAttemptUpdate({
      attemptId: attempt.id,
      examId: attempt.examId,
      studentId: attempt.studentId,
      status: 'auto_submitted',
    });

    // Auto-grade the auto-submitted attempt (async, don't wait)
    import('../services/grading.service.js').then(({ autoGradeAttemptService }) => {
      return autoGradeAttemptService(attempt.id);
    }).catch((err) => {
      logger.error('Auto-grading failed after auto-submission', { attemptId: attempt.id, error: err.message });
    });
  }

  const expiresAt = new Date(endMs);
  const payload = {
    remainingSeconds: Math.max(0, remainingSeconds),
    serverTime: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
  await cacheSet(cacheKeyTime, { ...payload, expiresAt: payload.expiresAt }, CACHE_ATTEMPT_TIME_TTL);

  res.json(new ApiResponse(200, payload, "Time"));
});

/**
 * SERVER TIME (optional)
 */
export const getServerTime = asyncHandler(async (req, res) => {
  res.json(new ApiResponse(200, { serverTime: new Date().toISOString() }, "Server time"));
});

/**
 * CONNECTION EVENTS (disconnect / reconnect)
 */
export const reportConnectionEvent = asyncHandler(async (req, res) => {
  const attempt = req.attempt;
  const { eventType, clientTimestamp } = req.body || {};
  if (!["disconnect", "reconnect"].includes(eventType)) {
    throw new ApiError(400, "eventType must be disconnect or reconnect");
  }
  if (attempt.status !== "in_progress") {
    throw new ApiError(400, "Attempt is not in progress");
  }

  const now = new Date();
  let publishedDuration = null;
  if (eventType === "disconnect") {
    await prisma.connectionEvent.create({
      data: {
        attemptId: attempt.id,
        eventType: "disconnect",
        disconnectedAt: now,
      },
    });
    const meta = getClientMeta(req);
    await appendAuditLog({
      attemptId: attempt.id,
      eventType: "connection_disconnect",
      eventData: { clientTimestamp: clientTimestamp || null },
      serverTimestamp: now,
      clientTimestamp: clientTimestamp ? new Date(clientTimestamp) : null,
      ...meta,
    });
  } else {
    const last = await prisma.connectionEvent.findFirst({
      where: { attemptId: attempt.id },
      orderBy: { createdAt: "desc" },
    });
    let durationSeconds = null;
    if (last?.disconnectedAt) {
      const disconnectedAt = last.disconnectedAt instanceof Date ? last.disconnectedAt : new Date(last.disconnectedAt);
      durationSeconds = Math.floor((now.getTime() - disconnectedAt.getTime()) / 1000);
      publishedDuration = durationSeconds;
      await prisma.connectionEvent.update({
        where: { id: last.id },
        data: { reconnectedAt: now, durationSeconds },
      });
    } else {
      await prisma.connectionEvent.create({
        data: {
          attemptId: attempt.id,
          eventType: "reconnect",
          reconnectedAt: now,
        },
      });
    }
    const meta = getClientMeta(req);
    await appendAuditLog({
      attemptId: attempt.id,
      eventType: "connection_reconnect",
      eventData: { durationSeconds },
      serverTimestamp: now,
      ...meta,
    });
  }

  // Realtime fan-out for instructor dashboards.
  publishConnectionEvent({
    attemptId: attempt.id,
    eventType,
    durationSeconds: publishedDuration,
  });

  res.json(new ApiResponse(200, null, "Event recorded"));
});

/**
 * LIST AUDIT LOG (replay)
 */
export const listAuditLog = asyncHandler(async (req, res) => {
  const attempt = req.attempt;
  const logs = await prisma.auditLog.findMany({
    where: { attemptId: attempt.id },
    orderBy: { serverTimestamp: "asc" },
  });
  res.json(new ApiResponse(200, logs, "Audit log"));
});

/**
 * VERIFY AUDIT CHAIN
 */
export const verifyAuditChain = asyncHandler(async (req, res) => {
  const attempt = req.attempt;
  const logs = await prisma.auditLog.findMany({
    where: { attemptId: attempt.id },
    orderBy: { serverTimestamp: "asc" },
  });
  const { computeAuditHash } = await import("../utils/auditHash.js");
  const GENESIS = "GENESIS";
  let prevHash = GENESIS;
  for (let i = 0; i < logs.length; i++) {
    const log = logs[i];
    const serverTs = log.serverTimestamp instanceof Date ? log.serverTimestamp : new Date(log.serverTimestamp);
    const clientTs = log.clientTimestamp == null ? null : (log.clientTimestamp instanceof Date ? log.clientTimestamp : new Date(log.clientTimestamp));
    const expected = computeAuditHash(
      prevHash,
      log.eventType,
      log.eventData,
      serverTs,
      clientTs
    );
    if (expected !== log.logHash) {
      return res.json(
        new ApiResponse(200, { valid: false, firstBrokenIndex: i, logId: log.id }, "Chain invalid")
      );
    }
    prevHash = log.logHash;
  }
  res.json(new ApiResponse(200, { valid: true }, "Chain valid"));
});

/**
 * LIST VIOLATIONS FOR ATTEMPT
 */
export const listViolationsForAttempt = asyncHandler(async (req, res) => {
  const attempt = req.attempt;
  const violations = await prisma.integrityViolation.findMany({
    where: { attemptId: attempt.id },
    orderBy: { createdAt: "desc" },
  });
  res.json(new ApiResponse(200, violations, "Violations"));
});

/**
 * POST AUDIT LOG (from frontend - proctoring events)
 * Creates immutable audit log entry and optionally creates integrity violations
 */
export const postAuditLog = asyncHandler(async (req, res) => {
  const { attemptId } = req.params;
  const { eventType, eventData, clientTimestamp } = req.body;
  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
  });
  if (!attempt) {
    throw new ApiError(404, "Attempt not found");
  }
  if (attempt.studentId !== req.user.id) {
    throw new ApiError(403, "Forbidden");
  }
  if (attempt.status !== "in_progress") {
    throw new ApiError(400, "Attempt is not in progress");
  }

  const serverTime = new Date();
  const meta = getClientMeta(req);
  
  // Create audit log with immutable hash chain
  const auditLog = await appendAuditLog({
    attemptId,
    eventType,
    eventData: typeof eventData === "object" ? eventData : { message: eventData },
    serverTimestamp: serverTime,
    clientTimestamp: clientTimestamp ? new Date(clientTimestamp) : null,
    ...meta,
  });

  // Create integrity violations for certain event types
  const violationEventTypes = [
    "tab_switch",
    "tab-switch",
    "copy_detected",
    "copy-attempt",
    "paste_detected",
    "paste-attempt",
    "fullscreen_exit_attempt",
    "fullscreen-exit-attempt",
    "fullscreen_warning_shown",
    "fullscreen-warning-shown",
    "exam_terminated",
    "exam-terminated-fullscreen",
  ];

  if (violationEventTypes.includes(eventType)) {
    let severity = "low";
    const normalizedType = eventType.replace(/-/g, "_");
    if (normalizedType === "exam_terminated" || normalizedType === "exam_terminated_fullscreen") {
      severity = "critical";
    } else if (normalizedType === "fullscreen_exit_attempt" || normalizedType === "tab_switch") {
      severity = "high";
    } else if (normalizedType === "copy_detected" || normalizedType === "copy_attempt" || normalizedType === "paste_detected" || normalizedType === "paste_attempt") {
      severity = "medium";
    }

    await createViolation({
      attemptId,
      violationType: eventType,
      severity,
      details: {
        eventType,
        eventData: typeof eventData === "object" ? eventData : { message: eventData },
        clientTimestamp: clientTimestamp ? new Date(clientTimestamp).toISOString() : null,
        serverTimestamp: serverTime.toISOString(),
        auditLogId: auditLog.id,
      },
    });
  }

  res.status(201).json(new ApiResponse(201, auditLog, "Audit log created"));
});

/**
 * GET AVAILABLE EXAMS (student)
 */
export const getAvailableExams = asyncHandler(async (req, res) => {
  const studentId = req.user.id;
  const now = new Date();
  const exams = await prisma.exam.findMany({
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
              status: { in: ["submitted", "auto_submitted", "graded"] },
            },
          },
          questions: true,
        },
      },
      attempts: {
        where: { studentId, status: "in_progress" },
        select: { id: true },
        take: 1,
      },
    },
  });
  const available = exams.filter((e) => {
    const completed = e._count.attempts;
    return completed < (e.maxAttempts ?? 1);
  });
  const safe = available.map(({ _count, attempts, ...e }) => ({
    ...e,
    questionCount: _count?.questions ?? 0,
    inProgressAttemptId: attempts?.[0]?.id ?? null,
  }));
  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.status(200).json(new ApiResponse(200, safe, "Available exams"));
});

/**
 * GET UPCOMING EXAMS (student) — published exams with startTime > now
 */
export const getUpcomingExams = asyncHandler(async (req, res) => {
  const studentId = req.user.id;
  const now = new Date();
  const exams = await prisma.exam.findMany({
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
          status: { in: ["submitted", "auto_submitted", "graded"] },
        },
        select: { id: true },
      },
    },
  });
  const safe = exams.map((e) => {
    const { attempts, _count, ...rest } = e;
    return {
      ...rest,
      questionCount: _count?.questions ?? 0,
      completedAttempts: attempts?.length ?? 0,
    };
  });
  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.status(200).json(new ApiResponse(200, safe, "Upcoming exams"));
});

/**
 * MY ATTEMPTS (all for current student)
 */
export const getMyAttempts = asyncHandler(async (req, res) => {
  const studentId = req.user.id;
  const attempts = await prisma.examAttempt.findMany({
    where: { studentId },
    orderBy: [{ serverSubmitTime: "desc" }, { serverStartTime: "desc" }],
    include: {
      exam: { select: { id: true, title: true } },
    },
  });
  const safe = attempts.map(({ exam, ...a }) => ({
    ...a,
    examTitle: exam?.title ?? null,
  }));
  res.set("Cache-Control", "no-store, no-cache, must-revalidate");
  res.status(200).json(new ApiResponse(200, safe, "My attempts"));
});

/**
 * MY ATTEMPTS FOR EXAM
 */
export const getMyAttemptsForExam = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const studentId = req.user.id;
  const attempts = await prisma.examAttempt.findMany({
    where: { examId, studentId },
    orderBy: { attemptNumber: "asc" },
    select: {
      id: true,
      attemptNumber: true,
      status: true,
      serverStartTime: true,
      serverSubmitTime: true,
      score: true,
      maxScore: true,
      percentage: true,
    },
  });
  res.json(new ApiResponse(200, attempts, "My attempts"));
});

// ─── Computer-Adaptive Testing (CAT) ─────────────────────────────────────────
//
// Adaptive exams deliver one question at a time, picking each next item from the bank
// to maximize Fisher information at the student's current ability estimate. The state
// machine on an attempt is:
//
//   client GET /attempts/:id/next-question
//     1. server reads prior responses (latest version per question)
//     2. judges each as correct/incorrect against the question's correctAnswer
//     3. runs 2PL MLE on (a_i, b_i, x_i) to get new theta + SE
//     4. writes theta + SE to ExamAttempt
//     5. if SE <= target (after minQuestions), return { done: true, ... } so the
//        client transitions to submit
//     6. otherwise selects the next item by max info from calibrated, undelivered,
//        objective questions in this exam, appends it to deliveredQuestionIds,
//        and returns it (without correctAnswer)

// Judge whether a single answer is correct, mirroring grading.service auto-grader for
// objective questions. Returns null if the answer can't be judged (essay, no correct
// answer set, malformed).
function judgeObjective({ question, answer, attemptId, examId, randomizeOptions }) {
  const isObjective = question.questionType === 'multiple_choice' || question.questionType === 'true_false';
  if (!isObjective || question.correctAnswer == null) return null;
  let given = null;
  if (answer.answerData != null) {
    given = typeof answer.answerData === 'object' ? answer.answerData.value : answer.answerData;
  } else if (answer.answerText != null) {
    const parsed = Number(answer.answerText);
    given = !Number.isNaN(parsed) ? parsed : answer.answerText;
  }
  const normCorrect = normalizeObjectiveAnswer(question.correctAnswer, question.questionType);
  const normGiven = normalizeObjectiveAnswer(given, question.questionType);
  if (normCorrect == null || normGiven == null) return null;

  if (randomizeOptions && Array.isArray(question.options) && question.options.length > 0 &&
      normCorrect >= 0 && normCorrect < question.options.length) {
    const shuffled = shuffledOptionOrder(attemptId, examId, question.id, question.options);
    const correctValue = question.options[normCorrect];
    const expectedIndex = shuffled.indexOf(correctValue);
    return expectedIndex >= 0 && normGiven === expectedIndex;
  }
  return normCorrect === normGiven;
}

/**
 * GET /api/v1/attempts/:attemptId/next-question
 *
 * Adaptive item delivery. Computes the next item to serve based on prior responses,
 * updates the running ability estimate, and returns either:
 *   { done: true, abilityEstimate, abilityStandardError, deliveredCount, reason }
 *   { done: false, question, abilityEstimate, abilityStandardError, deliveredCount }
 */
export const getNextAdaptiveQuestion = asyncHandler(async (req, res) => {
  const attempt = req.attempt; // attemptOwnership middleware
  if (attempt.status !== 'in_progress') {
    throw new ApiError(400, 'Attempt is not in progress');
  }
  const exam = await prisma.exam.findUnique({ where: { id: attempt.examId } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (exam.deliveryMode !== 'adaptive') {
    throw new ApiError(400, `Exam is not adaptive (deliveryMode=${exam.deliveryMode}). Use /questions for fixed exams.`);
  }
  const config = resolveAdaptiveConfig(exam.adaptiveConfig);

  // 1. Pull all attached + calibrated objective questions for this exam.
  const examQuestions = await prisma.examQuestion.findMany({
    where: { examId: exam.id },
    include: { question: true },
  });
  const stats = await prisma.questionStatistics.findMany({
    where: { examId: exam.id, calibratedAt: { not: null } },
  });
  const statsByQ = new Map(stats.map((s) => [s.questionId, s]));

  // Eligible items: objective, calibrated, in this exam.
  const eligible = examQuestions
    .filter((eq) => eq.question.questionType === 'multiple_choice' || eq.question.questionType === 'true_false')
    .filter((eq) => statsByQ.has(eq.questionId))
    .map((eq) => {
      const s = statsByQ.get(eq.questionId);
      const b = s?.difficultyIndex != null ? Number(s.difficultyIndex) : 0;
      const a = s?.discriminationIndex != null ? Number(s.discriminationIndex) : 1;
      return { id: eq.questionId, b, a, question: eq.question, pointsOverride: eq.pointsOverride };
    });

  if (eligible.length === 0) {
    throw new ApiError(400, 'No calibrated objective questions are available for adaptive delivery. Run calibration first.');
  }

  // 2. Pull prior answers (latest version per question) for theta estimation.
  const priorAnswers = await prisma.studentAnswer.findMany({
    where: { attemptId: attempt.id },
    orderBy: { version: 'desc' },
  });
  const latestPerQ = new Map();
  for (const a of priorAnswers) {
    if (!latestPerQ.has(a.questionId)) latestPerQ.set(a.questionId, a);
  }

  // 3. Score each prior answer to {0,1}, paired with that item's (a, b).
  const eligibleById = new Map(eligible.map((it) => [it.id, it]));
  const responseItems = [];
  const responseScores = [];
  for (const [qid, ans] of latestPerQ) {
    const item = eligibleById.get(qid);
    if (!item) continue;
    const verdict = judgeObjective({
      question: item.question,
      answer: ans,
      attemptId: attempt.id,
      examId: exam.id,
      randomizeOptions: exam.randomizeOptions,
    });
    if (verdict == null) continue;
    responseItems.push({ a: item.a, b: item.b });
    responseScores.push(verdict ? 1 : 0);
  }

  // 4. Estimate ability. With zero responses, fall back to config.startDifficulty.
  const { theta, se } = responseItems.length === 0
    ? { theta: config.startDifficulty, se: Infinity }
    : estimateAbility(responseItems, responseScores, { start: attempt.abilityEstimate ?? config.startDifficulty });

  // 5. Persist running estimate on the attempt.
  await prisma.examAttempt.update({
    where: { id: attempt.id },
    data: {
      abilityEstimate: theta,
      abilityStandardError: Number.isFinite(se) ? se : null,
    },
  });

  // 6. Stopping rule.
  const responseCount = responseScores.length;
  const delivered = new Set(attempt.deliveredQuestionIds || []);
  const remaining = eligible.filter((it) => !delivered.has(it.id));

  const stop =
    remaining.length === 0 ||
    shouldStop({ responseCount, se, config });

  if (stop) {
    return res.json(new ApiResponse(200, {
      done: true,
      abilityEstimate: theta,
      abilityStandardError: Number.isFinite(se) ? se : null,
      deliveredCount: delivered.size,
      responseCount,
      reason: remaining.length === 0 ? 'pool_exhausted' :
              responseCount >= config.maxQuestions ? 'max_questions' :
              'precision_reached',
    }, 'Adaptive test complete — submit to finalize.'));
  }

  // 7. Pick the next item.
  const chosen = selectNextItem(remaining, theta, { randomesquePool: 5 });
  if (!chosen) {
    return res.json(new ApiResponse(200, {
      done: true,
      abilityEstimate: theta,
      abilityStandardError: Number.isFinite(se) ? se : null,
      deliveredCount: delivered.size,
      reason: 'no_items',
    }, 'No more items available'));
  }

  await prisma.examAttempt.update({
    where: { id: attempt.id },
    data: { deliveredQuestionIds: { push: chosen.id } },
  });

  // Strip correctAnswer before returning. Honor randomizeOptions on options as well.
  const q = chosen.question;
  const options = Array.isArray(q.options)
    ? (exam.randomizeOptions ? shuffledOptionOrder(attempt.id, exam.id, q.id, q.options) : q.options)
    : q.options;

  return res.json(new ApiResponse(200, {
    done: false,
    deliveredCount: delivered.size + 1,
    abilityEstimate: theta,
    abilityStandardError: Number.isFinite(se) ? se : null,
    information: chosen.information,
    question: {
      id: q.id,
      questionText: q.questionText,
      questionType: q.questionType,
      difficultyLevel: q.difficultyLevel,
      points: q.points,
      options,
      metadata: q.metadata,
    },
  }, 'Next question'));
});
