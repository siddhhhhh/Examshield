import express from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { saveAnswer } from "../controllers/answer.controller.js";

const router = express.Router();

router.post("/", verifyJWT, saveAnswer);

export default router;
