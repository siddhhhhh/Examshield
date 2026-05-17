import { Router } from 'express';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import {
  autoGradeAttempt,
  manualGradeAnswer,
  getAttemptResult,
  aiGradeAnswer,
  aiGradeAttempt,
  acceptAIGrade,
  listAIGradeSuggestions,
} from '../controllers/grading.controller.js';

const router = Router();

router.use(verifyJWT);

// Result: owner or instructor
router.get('/attempts/:attemptId/result', getAttemptResult);

// Auto-grade: admin/instructor (e.g. trigger after submit)
router.post('/attempts/:attemptId/grade', requireRole(['admin', 'instructor']), autoGradeAttempt);

// Manual grade: admin/instructor
router.patch('/answers/:id', requireRole(['admin', 'instructor']), manualGradeAnswer);

// AI grading: admin/instructor only
const onlyGraders = requireRole(['admin', 'instructor']);
router.post('/grading/answers/:answerId/ai-grade', onlyGraders, aiGradeAnswer);
router.get('/grading/answers/:answerId/ai-suggestions', onlyGraders, listAIGradeSuggestions);
router.post('/grading/attempts/:attemptId/ai-grade', onlyGraders, aiGradeAttempt);
router.post('/grading/ai-suggestions/:suggestionId/accept', onlyGraders, acceptAIGrade);

export default router;
