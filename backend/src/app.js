import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { API_PREFIX } from './constants.js';
import { getRedis } from './db/redis.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { notFoundHandler } from './middlewares/notFoundHandler.js';
import { requestIdMiddleware } from './middlewares/requestId.middleware.js';
import userRoutes from './routes/userRoutes.js';
import authRoutes from './routes/auth.routes.js';

// Load environment variables
dotenv.config();

const app = express();

// Disable ETag so API always returns 200 with body (no 304 Not Modified)
app.set('etag', false);

// Request id for logging (Part 1)
app.use(requestIdMiddleware);

// Security middleware
app.use(helmet());

// CORS configuration (with credentials: true, origin cannot be '*')
const corsOrigin = process.env.CORS_ORIGIN;
const defaultOrigins = [
  'http://localhost:5173', 'http://localhost:3000', 'http://localhost:8080',
  'http://127.0.0.1:5173', 'http://127.0.0.1:3000', 'http://127.0.0.1:8080',
];
const allowedOrigins = !corsOrigin || corsOrigin === '*'
  ? defaultOrigins
  : corsOrigin.split(',').map((o) => o.trim()).filter(Boolean);
app.use(cors({
  origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
  credentials: true,
}));

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging middleware
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Health check route
app.get('/health', async (req, res) => {
  const redis = getRedis();
  let redisStatus = 'disabled';
  if (redis) {
    try {
      await redis.ping();
      redisStatus = 'connected';
    } catch {
      redisStatus = 'disconnected';
    }
  }
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    redis: redisStatus,
  });
});
import attemptRoutes from "./routes/attempt.routes.js";
import answerRoutes from "./routes/answer.routes.js";

app.use("/api/attempts", attemptRoutes);
app.use("/api/answers", answerRoutes);
import questionBankRoutes from './routes/questionBank.routes.js';
import questionRoutes from './routes/question.routes.js';
import examRoutes from './routes/exam.routes.js';
import accommodationRoutes from './routes/accommodation.routes.js';
import gradingRoutes from './routes/grading.routes.js';
import violationRoutes from "./routes/violation.routes.js";
import geminiRoutes from "./routes/gemini.routes.js";
import mockTestRoutes from "./routes/mockTest.routes.js";
import emailScheduleRoutes from "./routes/emailSchedule.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";

// ---- AI (Gemini) - instructor only ----
app.use(`${API_PREFIX}/ai`, geminiRoutes);

// ---- Mock Test - student only ----
app.use(`${API_PREFIX}/mock-test`, mockTestRoutes);

// ---- Dashboard routes ----
app.use(`${API_PREFIX}/dashboard`, dashboardRoutes);

// ---- Part 2 routes (exam taking, sync, integrity) ----
app.use(`${API_PREFIX}/attempts`, attemptRoutes);
app.use(`${API_PREFIX}/exams`, examRoutes);
app.use(`${API_PREFIX}/violations`, violationRoutes);

// Backward compat (legacy paths)
app.use("/api/attempts", attemptRoutes);
app.use("/api/answers", answerRoutes);
// API routes
app.use(`${API_PREFIX}/auth`, authRoutes);
app.use(`${API_PREFIX}/users`, userRoutes);

// ---- Part 1 routes ----
app.use(`${API_PREFIX}/question-banks`, questionBankRoutes);
app.use(`${API_PREFIX}/questions`, questionRoutes);
app.use(`${API_PREFIX}/exams`, examRoutes);
app.use(`${API_PREFIX}/accommodations`, accommodationRoutes);
app.use(`${API_PREFIX}/email-schedules`, emailScheduleRoutes);
app.use(API_PREFIX, gradingRoutes);

// 404 handler
app.use(notFoundHandler);

// Error handler (must be last)
app.use(errorHandler);

export default app;
