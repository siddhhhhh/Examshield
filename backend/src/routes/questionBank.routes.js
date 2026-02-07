import { Router } from 'express';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import {
  listQuestionBanks,
  createQuestionBank,
  getQuestionBank,
  updateQuestionBank,
  deleteQuestionBank,
  listQuestionsInBank,
} from '../controllers/questionBank.controller.js';

const router = Router();

router.use(verifyJWT);
router.use(requireRole(['admin', 'instructor']));

router.get('/', listQuestionBanks);
router.post('/', createQuestionBank);
router.get('/:id', getQuestionBank);
router.patch('/:id', updateQuestionBank);
router.delete('/:id', deleteQuestionBank);
router.get('/:id/questions', listQuestionsInBank);

export default router;
