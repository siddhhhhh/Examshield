import 'dotenv/config';
import { createServer } from 'http';
import app from './app.js';
import { PORT, NODE_ENV } from './constants.js';
import { connectDatabase, disconnectDatabase } from './db/connection.js';
import { connectRedis, disconnectRedis } from './db/redis.js';
import { startEmailScheduler, stopEmailScheduler } from './services/emailCron.service.js';
import { attachSocketServer, closeSocketServer } from './realtime/socketServer.js';

// Part 1: Environment validation at startup
const requiredEnvVars = ['DATABASE_URL', 'JWT_SECRET'];
const optionalButRecommended = ['REFRESH_TOKEN_SECRET'];
if (NODE_ENV === 'production') {
  const redisRequired = process.env.REDIS_URL || process.env.REDIS_HOST;
  if (!redisRequired) {
    console.error('❌ In production REDIS_URL or REDIS_HOST is required.');
    process.exit(1);
  }
}
for (const key of requiredEnvVars) {
  if (!process.env[key]?.trim()) {
    console.error(`❌ Missing required environment variable: ${key}`);
    process.exit(1);
  }
}
for (const key of optionalButRecommended) {
  if (!process.env[key]?.trim()) {
    console.warn(`⚠️ Optional env var not set: ${key} (recommended for refresh tokens)`);
  }
}

let server = null;

const startServer = async () => {
  try {
    // Connect to database
    await connectDatabase();
    console.log('✅ Database connected successfully');

    // Connect to Redis (optional)
    await connectRedis();

    // Start email cron scheduler (loads active schedules from DB)
    await startEmailScheduler();

    // Wrap Express in an HTTP server so we can attach Socket.IO to the same port.
    const httpServer = createServer(app);
    await attachSocketServer(httpServer);

    // Start server
    server = httpServer.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📝 Environment: ${NODE_ENV}`);
      console.log(`🌐 API available at http://localhost:${PORT}`);
      console.log(`🔌 WebSocket namespaces: /instructor, /student`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

const gracefulShutdown = async (signal) => {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  if (server) {
    server.close(async () => {
      try {
        stopEmailScheduler();
        await closeSocketServer();
        await disconnectDatabase();
        await disconnectRedis();
        console.log('✅ Closed all connections');
        process.exit(0);
      } catch (err) {
        console.error('❌ Error during shutdown:', err);
        process.exit(1);
      }
    });
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('❌ Unhandled Rejection:', err);
  process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught Exception:', err);
  process.exit(1);
});

startServer();
