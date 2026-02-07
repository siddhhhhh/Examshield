import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { validateRequest } from "../middlewares/validateRequest.js";
import {
  getAvailableExams,
  getMyAttemptsForExam,
} from "../controllers/attempt.controller.js";
import { listViolationsForExam } from "../controllers/violation.controller.js";
import { examIdParam } from "../validators/attempt.validators.js";

const router = express.Router();

// ---- Part 2: student exam list and exam-scoped violations ----

router.get("/available", verifyJWT, getAvailableExams);
router.get("/:examId/my-attempts", verifyJWT, examIdParam, validateRequest, getMyAttemptsForExam);
router.get("/:examId/violations", verifyJWT, examIdParam, validateRequest, listViolationsForExam);

export default router;
