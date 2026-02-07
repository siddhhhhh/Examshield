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
} from '../controllers/exam.controller.js';
import { requestAccommodation, listExamAccommodations, assignTimeExtension } from '../controllers/accommodation.controller.js';
import {
  getExamStatistics,
  getQuestionStatistics,
  getExamScores,
  getExamAnalytics,
  getExamSummaryEndpoint,
  generateExamSummaryEndpoint,
} from '../controllers/reporting.controller.js';

const router = Router();

router.use(verifyJWT);

// Student can request accommodation (no role required)
router.post('/:examId/accommodations', requestAccommodation);

router.use(requireRole(['admin', 'instructor']));

router.get('/', listExams);
router.post('/', createExam);

// More specific routes must come before generic :id routes
router.get('/:examId/questions', listExamQuestions);
router.post('/:examId/questions', attachExamQuestions);
router.get('/:examId/accommodations', listExamAccommodations);
router.post('/:examId/accommodations/assign', assignTimeExtension);
router.get('/:examId/statistics', getExamStatistics);
router.get('/:examId/question-statistics', getQuestionStatistics);
router.get('/:examId/scores', getExamScores);
router.get('/:examId/analytics', getExamAnalytics);
router.get('/:examId/summary', getExamSummaryEndpoint);
router.post('/:examId/summary/generate', generateExamSummaryEndpoint);

// Generic routes come last
router.get('/:id', getExam);
router.patch('/:id', updateExam);
router.delete('/:id', deleteExam);

export default router;
