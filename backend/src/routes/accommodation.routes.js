import { Router } from 'express';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { listMyAccommodations, updateAccommodation, assignTimeExtension } from '../controllers/accommodation.controller.js';

const router = Router();

router.use(verifyJWT);

router.get('/', listMyAccommodations);
router.patch('/:id', requireRole(['admin', 'instructor']), updateAccommodation);

export default router;
