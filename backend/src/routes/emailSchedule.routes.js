import { Router } from 'express';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import {
  listSchedules,
  createSchedule,
  getSchedule,
  updateSchedule,
  deleteSchedule,
  runNow,
} from '../controllers/emailSchedule.controller.js';

const router = Router();

router.use(verifyJWT);
router.use(requireRole(['instructor', 'admin']));

router.get('/', listSchedules);
router.post('/', createSchedule);
router.get('/:id', getSchedule);
router.patch('/:id', updateSchedule);
router.delete('/:id', deleteSchedule);
router.post('/:id/run-now', runNow);

export default router;
