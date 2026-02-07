import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import serverTime from "../middlewares/serverTime.middleware.js";
import {
  startAttempt,
  submitAttempt,
} from "../controllers/attempt.controller.js";

const router = express.Router();

router.post("/:examId/start", verifyJWT, serverTime, startAttempt);
router.post("/:attemptId/submit", verifyJWT, serverTime, submitAttempt);

export default router;
