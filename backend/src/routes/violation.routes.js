import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { validateRequest } from "../middlewares/validateRequest.js";
import { reviewViolation } from "../controllers/violation.controller.js";
import { violationIdParam, reviewViolationBody } from "../validators/attempt.validators.js";

const router = express.Router();

router.patch("/:id", verifyJWT, violationIdParam, reviewViolationBody, validateRequest, reviewViolation);

export default router;
