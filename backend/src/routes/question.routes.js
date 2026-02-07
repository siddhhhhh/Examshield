import { Router } from 'express';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import {
  listQuestions,
  createQuestion,
  getQuestion,
  updateQuestion,
  deleteQuestion,
} from '../controllers/question.controller.js';

const router = Router();

router.use(verifyJWT);
router.use(requireRole(['admin', 'instructor']));

router.get('/', listQuestions);
router.post('/', createQuestion);
router.get('/:id', getQuestion);
router.patch('/:id', updateQuestion);
router.delete('/:id', deleteQuestion);

export default router;
