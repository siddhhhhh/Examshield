import express from 'express';
import { registerUser, loginUser, logoutUser, refreshAccessToken, getCurrentUser } from '../controllers/userController.js';
import { verifyJWT } from '../middlewares/auth.middleware.js';
import { rateLimitByIp } from '../middlewares/rateLimit.middleware.js';

const router = express.Router();

// Brute-force protection on credential endpoints. Keyed by IP because callers are
// unauthenticated. Limits chosen to stay invisible to real users but block scripted attacks.
const loginLimiter = rateLimitByIp({
  prefix: 'login',
  windowSec: 60,
  max: 10,
  message: 'Too many login attempts. Please wait a minute and try again.',
});
const registerLimiter = rateLimitByIp({
  prefix: 'register',
  windowSec: 600,
  max: 5,
  message: 'Too many registration attempts. Please wait 10 minutes and try again.',
});
const refreshLimiter = rateLimitByIp({
  prefix: 'refresh',
  windowSec: 60,
  max: 30,
  message: 'Too many token refresh attempts. Please wait a minute.',
});

router.post('/register', registerLimiter, registerUser);
router.post('/login', loginLimiter, loginUser);
router.post('/logout', verifyJWT, logoutUser);
router.post('/refresh-token', refreshLimiter, refreshAccessToken);
router.get('/me', verifyJWT, getCurrentUser);

export default router;
