import { Router } from 'express';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import {
  autoGradeAttempt,
  manualGradeAnswer,
  getAttemptResult,
} from '../controllers/grading.controller.js';

const router = Router();

router.use(verifyJWT);

// Result: owner or instructor
router.get('/attempts/:attemptId/result', getAttemptResult);

// Auto-grade: admin/instructor (e.g. trigger after submit)
router.post('/attempts/:attemptId/grade', requireRole(['admin', 'instructor']), autoGradeAttempt);

// Manual grade: admin/instructor
router.patch('/answers/:id', requireRole(['admin', 'instructor']), manualGradeAnswer);

export default router;
