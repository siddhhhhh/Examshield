import { Router } from 'express';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import {
  listExams,
  createExam,
  getExam,
  updateExam,
  deleteExam,
  attachExamQuestions,
  listExamQuestions,
  calibrateExamEndpoint,
} from '../controllers/exam.controller.js';
import { requestAccommodation, listExamAccommodations, assignTimeExtension } from '../controllers/accommodation.controller.js';
import {
  getExamStatistics,
  getQuestionStatistics,
  getExamScores,
  getExamAnalytics,
  getExamSummaryEndpoint,
  generateExamSummaryEndpoint,
  getExamAttempts,
} from '../controllers/reporting.controller.js';
import { listViolationsForExam } from '../controllers/violation.controller.js';

const router = Router();

router.use(verifyJWT);

// Student can request accommodation (no role required)
router.post('/:examId/accommodations', requestAccommodation);

// GET / — list exams: students get published available+upcoming; instructors/admins get exams they created
router.get('/', listExams);
// GET /:id — any authenticated user; getExam uses canAccessExam (students may read published exams only)
router.get('/:id', getExam);

router.use(requireRole(['admin', 'instructor']));
router.post('/', createExam);
router.patch('/:id', updateExam);
router.delete('/:id', deleteExam);

// More specific routes must come before generic :id routes
router.get('/:examId/questions', listExamQuestions);
router.post('/:examId/questions', attachExamQuestions);
router.get('/:examId/accommodations', listExamAccommodations);
router.post('/:examId/accommodations/assign', assignTimeExtension);
router.get('/:examId/statistics', getExamStatistics);
router.get('/:examId/question-statistics', getQuestionStatistics);
router.get('/:examId/scores', getExamScores);
router.get('/:examId/attempts', getExamAttempts);
router.get('/:examId/analytics', getExamAnalytics);
router.get('/:examId/summary', getExamSummaryEndpoint);
router.post('/:examId/summary/generate', generateExamSummaryEndpoint);
router.get('/:examId/violations', listViolationsForExam);
// CAT: fit IRT params from completed attempts
router.post('/:examId/calibrate', calibrateExamEndpoint);

// Generic routes come last (already defined above, so remove duplicates)

export default router;
