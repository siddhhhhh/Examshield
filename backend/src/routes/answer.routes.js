import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { rateLimitAnswer } from "../middlewares/rateLimit.middleware.js";
import { validateRequest } from "../middlewares/validateRequest.js";
import { saveAnswer } from "../controllers/answer.controller.js";
import { saveAnswerBodyLegacy } from "../validators/attempt.validators.js";

const router = express.Router();

// Backward compat: POST / with attemptId in body
router.post("/", verifyJWT, rateLimitAnswer, saveAnswerBodyLegacy, validateRequest, saveAnswer);

export default router;
