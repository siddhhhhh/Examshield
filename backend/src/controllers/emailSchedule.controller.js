import prisma from '../db/connection.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { isEmailConfigured } from '../services/email.service.js';
import {
  addSchedule,
  updateSchedule as updateCronSchedule,
  removeSchedule as removeCronSchedule,
  runScheduleNow,
  isValidCronExpression,
} from '../services/emailCron.service.js';

/**
 * GET /api/v1/email-schedules
 * List schedules: instructor sees own, admin sees all.
 */
export const listSchedules = asyncHandler(async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const where = isAdmin ? {} : { createdById: req.user.id };

  const schedules = await prisma.emailSchedule.findMany({
    where,
    include: {
      createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      exam: { select: { id: true, title: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.status(200).json(
    new ApiResponse(200, { schedules, emailConfigured: isEmailConfigured() }, 'Success')
  );
});

/**
 * POST /api/v1/email-schedules
 * Create a schedule. Body: cronExpression, subject, body, examId? (optional).
 */
export const createSchedule = asyncHandler(async (req, res) => {
  const { cronExpression, subject, body, examId } = req.body;

  if (!cronExpression || !subject || body == null) {
    throw new ApiError(400, 'cronExpression, subject, and body are required');
  }

  if (!isValidCronExpression(cronExpression)) {
    throw new ApiError(400, 'Invalid cron expression. Use 5 fields: minute hour day month weekday (e.g. "0 9 * * *" for 9 AM daily)');
  }

  if (examId) {
    const exam = await prisma.exam.findUnique({ where: { id: examId } });
    if (!exam) throw new ApiError(404, 'Exam not found');
    if (exam.createdById !== req.user.id && req.user.role !== 'admin') {
      throw new ApiError(403, 'You can only schedule emails for your own exams');
    }
  }

  const schedule = await prisma.emailSchedule.create({
    data: {
      createdById: req.user.id,
      cronExpression: cronExpression.trim(),
      subject,
      body: String(body),
      examId: examId || null,
      isActive: true,
    },
    include: {
      createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      exam: { select: { id: true, title: true } },
    },
  });

  addSchedule(schedule);

  res.status(201).json(new ApiResponse(201, schedule, 'Schedule created'));
});

/**
 * GET /api/v1/email-schedules/:id
 */
export const getSchedule = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const schedule = await prisma.emailSchedule.findUnique({
    where: { id },
    include: {
      createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      exam: { select: { id: true, title: true } },
    },
  });

  if (!schedule) throw new ApiError(404, 'Schedule not found');
  if (schedule.createdById !== req.user.id && req.user.role !== 'admin') {
    throw new ApiError(403, 'Forbidden');
  }

  res.status(200).json(new ApiResponse(200, schedule, 'Success'));
});

/**
 * PATCH /api/v1/email-schedules/:id
 */
export const updateSchedule = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { cronExpression, subject, body, examId, isActive } = req.body;

  const existing = await prisma.emailSchedule.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Schedule not found');
  if (existing.createdById !== req.user.id && req.user.role !== 'admin') {
    throw new ApiError(403, 'Forbidden');
  }

  if (cronExpression !== undefined && !isValidCronExpression(cronExpression)) {
    throw new ApiError(400, 'Invalid cron expression');
  }

  const data = {};
  if (cronExpression !== undefined) data.cronExpression = cronExpression.trim();
  if (subject !== undefined) data.subject = subject;
  if (body !== undefined) data.body = String(body);
  if (examId !== undefined) data.examId = examId || null;
  if (typeof isActive === 'boolean') data.isActive = isActive;

  const schedule = await prisma.emailSchedule.update({
    where: { id },
    data,
    include: {
      createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      exam: { select: { id: true, title: true } },
    },
  });

  updateCronSchedule(schedule);

  res.status(200).json(new ApiResponse(200, schedule, 'Schedule updated'));
});

/**
 * DELETE /api/v1/email-schedules/:id
 */
export const deleteSchedule = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const existing = await prisma.emailSchedule.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Schedule not found');
  if (existing.createdById !== req.user.id && req.user.role !== 'admin') {
    throw new ApiError(403, 'Forbidden');
  }

  await prisma.emailSchedule.delete({ where: { id } });
  removeCronSchedule(id);

  res.status(200).json(new ApiResponse(200, null, 'Schedule deleted'));
});

/**
 * POST /api/v1/email-schedules/:id/run-now
 * Run this schedule once immediately (send to all students now).
 */
export const runNow = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const existing = await prisma.emailSchedule.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Schedule not found');
  if (existing.createdById !== req.user.id && req.user.role !== 'admin') {
    throw new ApiError(403, 'Forbidden');
  }

  await runScheduleNow(id);

  res.status(200).json(new ApiResponse(200, { message: 'Email run completed' }, 'Success'));
});
