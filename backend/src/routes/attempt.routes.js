import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import serverTime from "../middlewares/serverTime.middleware.js";
import { attemptOwnership } from "../middlewares/attemptOwnership.middleware.js";
import { rateLimitAnswer } from "../middlewares/rateLimit.middleware.js";
import { validateRequest } from "../middlewares/validateRequest.js";
import {
  getAttempt,
  startAttempt,
  submitAttempt,
  getInProgressAttempt,
  getAttemptStatus,
  getCheckpoint,
  saveCheckpoint,
  getQuestionsForAttempt,
  getRemainingTime,
  getServerTime,
  reportConnectionEvent,
  listAuditLog,
  verifyAuditChain,
  listViolationsForAttempt,
  postAuditLog,
  getAvailableExams,
  getUpcomingExams,
  getMyAttempts,
  getMyAttemptsForExam,
  getNextAdaptiveQuestion,
} from "../controllers/attempt.controller.js";
import { getAttemptResult } from "../controllers/grading.controller.js";
import { saveAnswer, batchSyncAnswers, getAnswersForAttempt } from "../controllers/answer.controller.js";
import {
  startAttemptParams,
  attemptIdParam,
  inProgressQuery,
  saveCheckpointBody,
  connectionEventBody,
  saveAnswerBody,
  batchSyncBody,
  postAuditLogBody,
} from "../validators/attempt.validators.js";

const router = express.Router();

// ── Student: list available & upcoming exams ───────────────────────
router.get("/available-exams", verifyJWT, getAvailableExams);
router.get("/upcoming-exams", verifyJWT, getUpcomingExams);
router.get("/server-time", verifyJWT, getServerTime);
router.get("/in-progress", verifyJWT, inProgressQuery, validateRequest, getInProgressAttempt);
router.get("/my-attempts", verifyJWT, getMyAttempts);
router.get("/exam/:examId/my-attempts", verifyJWT, getMyAttemptsForExam);

// ── Start attempt (examId in path) ────────────────────────────────────
router.post("/:examId/start", verifyJWT, serverTime, startAttemptParams, validateRequest, startAttempt);

// ── Attempt-scoped routes (attemptId) ──────────────────────────────────
// More specific routes must come before generic :attemptId route
router.get("/:attemptId/result", verifyJWT, attemptIdParam, validateRequest, attemptOwnership, getAttemptResult);
router.get("/:attemptId", verifyJWT, attemptIdParam, validateRequest, attemptOwnership, getAttempt);
router.post("/:attemptId/submit", verifyJWT, serverTime, attemptIdParam, validateRequest, attemptOwnership, submitAttempt);

router.get("/:attemptId/status", verifyJWT, attemptOwnership, getAttemptStatus);
router.get("/:attemptId/checkpoint", verifyJWT, attemptOwnership, getCheckpoint);
router.post("/:attemptId/checkpoint", verifyJWT, attemptOwnership, saveCheckpointBody, validateRequest, saveCheckpoint);
router.get("/:attemptId/questions", verifyJWT, attemptOwnership, getQuestionsForAttempt);
// Adaptive item delivery (one-at-a-time, IRT-driven)
router.get("/:attemptId/next-question", verifyJWT, attemptOwnership, getNextAdaptiveQuestion);
router.get("/:attemptId/remaining-time", verifyJWT, attemptOwnership, getRemainingTime);
router.post("/:attemptId/connection-event", verifyJWT, attemptOwnership, connectionEventBody, validateRequest, reportConnectionEvent);
router.get("/:attemptId/audit", verifyJWT, attemptOwnership, listAuditLog);
router.post("/:attemptId/audit", verifyJWT, attemptOwnership, attemptIdParam, postAuditLogBody, validateRequest, postAuditLog);
router.get("/:attemptId/verify-audit", verifyJWT, attemptOwnership, verifyAuditChain);
router.get("/:attemptId/violations", verifyJWT, attemptOwnership, listViolationsForAttempt);

// Answers (attemptId from params; body has questionId, version, etc.)
router.get("/:attemptId/answers", verifyJWT, attemptOwnership, getAnswersForAttempt);
router.post("/:attemptId/answers", verifyJWT, rateLimitAnswer, attemptOwnership, saveAnswerBody, validateRequest, (req, res, next) => {
  req.body.attemptId = req.params.attemptId;
  next();
}, saveAnswer);
router.post("/:attemptId/answers/batch", verifyJWT, attemptOwnership, batchSyncBody, validateRequest, batchSyncAnswers);

export default router;
