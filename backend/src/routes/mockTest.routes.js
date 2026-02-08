import express from 'express';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { generateMockTest, listMyMockTests } from '../controllers/mockTest.controller.js';

const router = express.Router();

router.use(verifyJWT, requireRole(['student']));

router.post('/generate', generateMockTest);
router.get('/list', listMyMockTests);

export default router;
