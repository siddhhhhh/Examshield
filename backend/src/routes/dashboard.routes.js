import express from 'express';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { getDashboardStats } from '../controllers/dashboard.controller.js';

const router = express.Router();

// All dashboard routes require authentication and instructor/admin role
router.use(verifyJWT, requireRole(['instructor', 'admin']));

router.get('/stats', getDashboardStats);

export default router;
