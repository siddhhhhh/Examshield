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

router.get("/:attemptId", verifyJWT, getAttempt);
router.post("/:examId/start", verifyJWT, serverTime, startAttempt);
router.post("/:attemptId/submit", verifyJWT, serverTime, submitAttempt);

export default router;
