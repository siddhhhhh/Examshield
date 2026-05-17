// Socket.IO server with JWT handshake auth, role-scoped namespaces, and (optional) Redis adapter.
//
// Topology:
//   /instructor namespace — instructors + admins only. Clients emit `join_exam` with an examId
//                           to subscribe to live monitoring events for that exam.
//   /student    namespace — students. Currently used for presence; we auto-join the student to
//                           `exam:${examId}` for any in-progress attempt they have.
//
// The publisher (./publisher.js) fans events out to `exam:${examId}` rooms in /instructor.

import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { createAdapter } from '@socket.io/redis-adapter';
import { getRedis } from '../db/redis.js';
import { UserModel } from '../models/User.js';

/** @type {import('socket.io').Server | null} */
let io = null;

const ROOM = (examId) => `exam:${examId}`;

// In-memory presence map: studentId -> Set<examId> (for which exams they currently have a live socket).
// We could push this to Redis for cross-node accuracy; sticking to in-memory keeps the first cut simple.
const studentPresence = new Map();

function trackPresence(studentId, examId, online) {
  if (!studentId || !examId) return;
  if (online) {
    if (!studentPresence.has(studentId)) studentPresence.set(studentId, new Set());
    studentPresence.get(studentId).add(examId);
  } else {
    const set = studentPresence.get(studentId);
    if (set) {
      set.delete(examId);
      if (set.size === 0) studentPresence.delete(studentId);
    }
  }
}

function getCorsOrigins() {
  const corsOrigin = process.env.CORS_ORIGIN;
  if (!corsOrigin || corsOrigin === '*') {
    return [
      'http://localhost:5173', 'http://localhost:3000', 'http://localhost:8080',
      'http://127.0.0.1:5173', 'http://127.0.0.1:3000', 'http://127.0.0.1:8080',
    ];
  }
  return corsOrigin.split(',').map((o) => o.trim()).filter(Boolean);
}

// Pull a JWT from the handshake. socket.io clients can pass `auth: { token }` or an
// `Authorization: Bearer ...` header. We accept either.
function extractToken(socket) {
  const auth = socket.handshake?.auth?.token;
  if (auth && typeof auth === 'string') return auth.startsWith('Bearer ') ? auth.slice(7) : auth;
  const header = socket.handshake?.headers?.authorization;
  if (header && header.startsWith('Bearer ')) return header.slice(7);
  return null;
}

async function authenticate(socket, next) {
  try {
    const token = extractToken(socket);
    if (!token) return next(new Error('Unauthorized'));
    const decoded = jwt.verify(token, process.env.JWT_SECRET || process.env.ACCESS_TOKEN_SECRET);
    const userId = decoded?.id ?? decoded?._id;
    const user = await UserModel.findById(userId);
    if (!user) return next(new Error('Unauthorized'));
    // Strip password before attaching.
    const { passwordHash: _pw, ...rest } = user;
    socket.user = rest;
    next();
  } catch (err) {
    next(new Error(err?.message || 'Unauthorized'));
  }
}

function requireRoles(roles) {
  return (socket, next) => {
    if (!socket.user) return next(new Error('Unauthorized'));
    if (!roles.includes(socket.user.role)) return next(new Error('Forbidden'));
    next();
  };
}

/**
 * Attach the Socket.IO server to an existing HTTP server.
 * Idempotent — safe to call once during boot. Returns the io instance.
 *
 * @param {import('http').Server} httpServer
 * @returns {Promise<import('socket.io').Server>}
 */
export async function attachSocketServer(httpServer) {
  if (io) return io;

  io = new Server(httpServer, {
    cors: { origin: getCorsOrigins(), credentials: true },
    // Keep the polling fallback so corporate proxies that block WS still work.
    transports: ['websocket', 'polling'],
  });

  // Optional Redis adapter for horizontal scaling. If Redis isn't configured we just stay
  // single-node; the publisher still works.
  const redis = getRedis();
  if (redis) {
    try {
      const pub = redis.duplicate();
      const sub = redis.duplicate();
      // ioredis lazyConnect — kick them.
      await Promise.all([pub.connect().catch(() => {}), sub.connect().catch(() => {})]);
      io.adapter(createAdapter(pub, sub));
      console.log('✅ Socket.IO Redis adapter attached');
    } catch (err) {
      console.warn('⚠️  Failed to attach socket.io redis adapter:', err.message);
    }
  } else {
    console.log('ℹ️  Socket.IO running without Redis adapter (single-node)');
  }

  // ---- /instructor namespace ----
  const instructorNs = io.of('/instructor');
  instructorNs.use(authenticate);
  instructorNs.use(requireRoles(['instructor', 'admin']));
  instructorNs.on('connection', (socket) => {
    socket.emit('connected', { userId: socket.user.id, role: socket.user.role });

    socket.on('join_exam', (examId, ack) => {
      if (!examId || typeof examId !== 'string') {
        return ack?.({ ok: false, error: 'examId required' });
      }
      socket.join(ROOM(examId));
      // Send a presence snapshot for this exam so the dashboard hydrates instantly.
      const onlineStudents = Array.from(studentPresence.entries())
        .filter(([, exams]) => exams.has(examId))
        .map(([studentId]) => studentId);
      ack?.({ ok: true, examId, onlineStudents });
    });

    socket.on('leave_exam', (examId, ack) => {
      if (examId) socket.leave(ROOM(examId));
      ack?.({ ok: true });
    });
  });

  // ---- /student namespace (presence) ----
  const studentNs = io.of('/student');
  studentNs.use(authenticate);
  studentNs.use(requireRoles(['student']));
  studentNs.on('connection', (socket) => {
    socket.emit('connected', { userId: socket.user.id });

    socket.on('join_exam', (examId, ack) => {
      if (!examId || typeof examId !== 'string') {
        return ack?.({ ok: false, error: 'examId required' });
      }
      socket.join(ROOM(examId));
      trackPresence(socket.user.id, examId, true);
      // Notify any watching instructors.
      instructorNs.to(ROOM(examId)).emit('presence', {
        studentId: socket.user.id,
        examId,
        online: true,
        at: new Date().toISOString(),
      });
      // Remember on the socket so we can fire `offline` on disconnect.
      const list = socket.data.exams || (socket.data.exams = new Set());
      list.add(examId);
      ack?.({ ok: true });
    });

    socket.on('disconnect', () => {
      const exams = socket.data.exams;
      if (!exams) return;
      const at = new Date().toISOString();
      for (const examId of exams) {
        trackPresence(socket.user.id, examId, false);
        instructorNs.to(ROOM(examId)).emit('presence', {
          studentId: socket.user.id,
          examId,
          online: false,
          at,
        });
      }
    });
  });

  return io;
}

/** Get the singleton io. Returns null if `attachSocketServer` hasn't run yet. */
export function getIO() {
  return io;
}

/** Get the instructor namespace, or null. Convenience for publisher. */
export function getInstructorNs() {
  return io ? io.of('/instructor') : null;
}

export const examRoom = ROOM;

export async function closeSocketServer() {
  if (!io) return;
  await new Promise((resolve) => io.close(resolve));
  io = null;
  studentPresence.clear();
}
