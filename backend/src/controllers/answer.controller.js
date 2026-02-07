import prisma from "../db/connection.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import { appendAuditLog } from "../services/audit.service.js";
import { setHeartbeat } from "../utils/cache.js";

function getClientMeta(req) {
  return {
    ipAddress: req.ip || req.connection?.remoteAddress || null,
    userAgent: req.get?.("user-agent") || null,
  };
}

/**
 * Save single answer (enhanced: audit log, optional SyncQueue).
 * Body: attemptId, questionId, answerText?, answerData?, version, clientTimestamp?
 * Or when mounted under attempts: attemptId from params.
 */
export const saveAnswer = asyncHandler(async (req, res) => {
  const attemptId = req.body.attemptId ?? req.params.attemptId;
  const { questionId, answerText, answerData, version, clientTimestamp } = req.body;

  if (!attemptId || !questionId || version == null) {
    throw new ApiError(400, "attemptId, questionId and version are required");
  }

  const attempt = await prisma.examAttempt.findUnique({
    where: { id: attemptId },
  });
  if (!attempt) throw new ApiError(404, "Attempt not found");
  if (attempt.studentId !== req.user.id) {
    throw new ApiError(403, "Not your attempt");
  }
  if (attempt.status !== "in_progress") {
    throw new ApiError(400, "Attempt is not in progress");
  }

  const latestAnswer = await prisma.studentAnswer.findFirst({
    where: { attemptId, questionId },
    orderBy: { version: "desc" },
  });

  if (latestAnswer && version <= latestAnswer.version) {
    throw new ApiError(409, "Stale answer version detected");
  }

  const savedAtClient = clientTimestamp ? new Date(clientTimestamp) : new Date();
  const serverTime = new Date();

  const queueEntry = await prisma.syncQueue.create({
    data: {
      attemptId,
      operationType: "answer",
      payload: { questionId, answerText, answerData, version, clientTimestamp: clientTimestamp ?? null },
      clientTimestamp: savedAtClient,
      status: "pending",
    },
  }).catch(() => null);

  const answer = await prisma.studentAnswer.create({
    data: {
      attemptId,
      questionId,
      answerText: answerText ?? null,
      answerData: answerData ?? null,
      version,
      savedAtClient,
    },
  });

  const meta = getClientMeta(req);
  await appendAuditLog({
    attemptId,
    eventType: "answer_save",
    eventData: { questionId, version },
    serverTimestamp: serverTime,
    clientTimestamp: clientTimestamp ? new Date(clientTimestamp) : null,
    ...meta,
  });

  if (queueEntry) {
    await prisma.syncQueue.update({
      where: { id: queueEntry.id },
      data: { status: "completed", processedAt: serverTime },
    }).catch(() => {});
  }

  await setHeartbeat(attemptId);

  res.status(201).json(
    new ApiResponse(201, answer, "Answer saved successfully")
  );
});

/**
 * Batch sync answers. Body: { answers: [{ questionId, answerText?, answerData?, version, clientTimestamp? }] }
 */
export const batchSyncAnswers = asyncHandler(async (req, res) => {
  const attemptId = req.params.attemptId;
  const attempt = req.attempt;
  if (attempt.status !== "in_progress") {
    throw new ApiError(400, "Attempt is not in progress");
  }
  if (attempt.studentId !== req.user.id) {
    throw new ApiError(403, "Not your attempt");
  }

  const { answers } = req.body || {};
  if (!Array.isArray(answers) || answers.length === 0) {
    return res.json(new ApiResponse(200, { accepted: [], rejected: [] }, "No answers to sync"));
  }

  const sorted = [...answers].sort((a, b) => {
    const ta = a.clientTimestamp ? new Date(a.clientTimestamp).getTime() : 0;
    const tb = b.clientTimestamp ? new Date(b.clientTimestamp).getTime() : 0;
    if (ta !== tb) return ta - tb;
    return (a.questionId || "").localeCompare(b.questionId || "");
  });

  const accepted = [];
  const rejected = [];
  const serverTime = new Date();
  const meta = getClientMeta(req);

  for (const item of sorted) {
    const { questionId, answerText, answerData, version, clientTimestamp } = item;
    if (!questionId || version == null) {
      rejected.push({ questionId: item.questionId, reason: "missing questionId or version" });
      continue;
    }

    const latest = await prisma.studentAnswer.findFirst({
      where: { attemptId, questionId },
      orderBy: { version: "desc" },
    });
    if (latest && version <= latest.version) {
      rejected.push({ questionId, version, reason: "stale version" });
      continue;
    }

    const savedAtClient = clientTimestamp ? new Date(clientTimestamp) : serverTime;
    await prisma.studentAnswer.create({
      data: {
        attemptId,
        questionId,
        answerText: answerText ?? null,
        answerData: answerData ?? null,
        version,
        savedAtClient,
      },
    });
    await appendAuditLog({
      attemptId,
      eventType: "answer_save",
      eventData: { questionId, version },
      serverTimestamp: serverTime,
      clientTimestamp: clientTimestamp ? new Date(clientTimestamp) : null,
      ...meta,
    });
    accepted.push({ questionId, version });
  }

  if (accepted.length > 0) {
    await appendAuditLog({
      attemptId,
      eventType: "sync_batch",
      eventData: { accepted: accepted.length, rejected: rejected.length },
      serverTimestamp: serverTime,
      ...meta,
    });
    await setHeartbeat(attemptId);
  }

  res.json(new ApiResponse(200, { accepted, rejected }, "Sync completed"));
});

/**
 * Get all synced answers for an attempt (owner or admin).
 */
export const getAnswersForAttempt = asyncHandler(async (req, res) => {
  const attempt = req.attempt;
  const answers = await prisma.studentAnswer.findMany({
    where: { attemptId: attempt.id },
    orderBy: [{ questionId: "asc" }, { version: "desc" }],
  });
  const byQuestion = {};
  for (const a of answers) {
    if (!byQuestion[a.questionId]) {
      byQuestion[a.questionId] = a;
    }
  }
  res.json(new ApiResponse(200, Object.values(byQuestion), "Answers"));
});
