import express from 'express';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import { requireInstructorOrAdmin } from '../middlewares/role.middleware.js';
import { validateRequest } from '../middlewares/validateRequest.js';
import {
  generateQuestions,
  generateExamOutline,
  chat,
} from '../controllers/gemini.controller.js';
import {
  generateQuestionsBody,
  generateExamOutlineBody,
  chatBody,
} from '../validators/gemini.validators.js';

const router = express.Router();

// All AI routes: JWT + instructor or admin only
router.use(verifyJWT, requireInstructorOrAdmin);

router.post('/generate-questions', generateQuestionsBody, validateRequest, generateQuestions);
router.post('/generate-exam-outline', generateExamOutlineBody, validateRequest, generateExamOutline);
router.post('/chat', chatBody, validateRequest, chat);

export default router;
