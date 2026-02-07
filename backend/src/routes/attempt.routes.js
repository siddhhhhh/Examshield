import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import serverTime from "../middlewares/serverTime.middleware.js";
import { attemptOwnership } from "../middlewares/attemptOwnership.middleware.js";
import { rateLimitAnswer } from "../middlewares/rateLimit.middleware.js";
import { validateRequest } from "../middlewares/validateRequest.js";
import {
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
} from "../controllers/attempt.controller.js";
import { saveAnswer, batchSyncAnswers, getAnswersForAttempt } from "../controllers/answer.controller.js";
import {
  startAttemptParams,
  attemptIdParam,
  inProgressQuery,
  saveCheckpointBody,
  connectionEventBody,
  saveAnswerBody,
  batchSyncBody,
} from "../validators/attempt.validators.js";

const router = express.Router();

// ---- Order: specific paths before :param ----

router.get("/in-progress", verifyJWT, inProgressQuery, validateRequest, getInProgressAttempt);
router.get("/time", verifyJWT, getServerTime);

router.post("/:examId/start", verifyJWT, serverTime, startAttemptParams, validateRequest, startAttempt);

router.get("/:attemptId", verifyJWT, attemptIdParam, validateRequest, attemptOwnership, getAttemptStatus);
router.post("/:attemptId/submit", verifyJWT, serverTime, attemptIdParam, validateRequest, attemptOwnership, submitAttempt);
router.get("/:attemptId/questions", verifyJWT, attemptIdParam, validateRequest, attemptOwnership, getQuestionsForAttempt);
router.get("/:attemptId/time", verifyJWT, attemptIdParam, validateRequest, attemptOwnership, getRemainingTime);
router.get("/:attemptId/checkpoint", verifyJWT, attemptIdParam, validateRequest, attemptOwnership, getCheckpoint);
router.put("/:attemptId/checkpoint", verifyJWT, attemptIdParam, saveCheckpointBody, validateRequest, attemptOwnership, saveCheckpoint);
router.post("/:attemptId/events", verifyJWT, attemptIdParam, connectionEventBody, validateRequest, attemptOwnership, reportConnectionEvent);
router.get("/:attemptId/audit", verifyJWT, attemptIdParam, validateRequest, attemptOwnership, listAuditLog);
router.get("/:attemptId/audit/verify", verifyJWT, attemptIdParam, validateRequest, attemptOwnership, verifyAuditChain);
router.get("/:attemptId/violations", verifyJWT, attemptIdParam, validateRequest, attemptOwnership, listViolationsForAttempt);
router.get("/:attemptId/answers", verifyJWT, attemptIdParam, validateRequest, attemptOwnership, getAnswersForAttempt);
router.post("/:attemptId/sync", verifyJWT, rateLimitAnswer, attemptIdParam, batchSyncBody, validateRequest, attemptOwnership, batchSyncAnswers);
router.post("/:attemptId/answers", verifyJWT, rateLimitAnswer, attemptIdParam, saveAnswerBody, validateRequest, attemptOwnership, saveAnswer);

export default router;
