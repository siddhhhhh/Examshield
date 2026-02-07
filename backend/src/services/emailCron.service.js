import cron from 'node-cron';
import prisma from '../db/connection.js';
import { sendBulkEmail } from './email.service.js';
import { logger } from '../utils/logger.js';

/** Map scheduleId -> cron task (so we can stop on update/delete) */
const scheduledTasks = new Map();

/**
 * Get list of student emails to send to.
 * @param {string|null} examId - If set, only students who have an attempt for this exam; else all students.
 */
async function getStudentEmails(examId) {
  if (examId) {
    const attempts = await prisma.examAttempt.findMany({
      where: { examId },
      select: { studentId: true },
      distinct: ['studentId'],
    });
    const userIds = attempts.map((a) => a.studentId);
    if (userIds.length === 0) return [];
    const users = await prisma.user.findMany({
      where: { id: { in: userIds }, role: 'student', isActive: true },
      select: { email: true },
    });
    return users.map((u) => u.email).filter(Boolean);
  }

  const users = await prisma.user.findMany({
    where: { role: 'student', isActive: true },
    select: { email: true },
  });
  return users.map((u) => u.email).filter(Boolean);
}

/**
 * Run a single schedule: fetch students, send email, update lastRunAt.
 */
async function runSchedule(schedule) {
  const { id, subject, body, examId } = schedule;
  try {
    const emails = await getStudentEmails(examId);
    if (emails.length === 0) {
      logger.info('Email schedule skipped: no students', { scheduleId: id, examId });
      await prisma.emailSchedule.update({
        where: { id },
        data: { lastRunAt: new Date() },
      });
      return;
    }

    const result = await sendBulkEmail(emails, { subject, text: body, html: body });
    await prisma.emailSchedule.update({
      where: { id },
      data: { lastRunAt: new Date() },
    });
    logger.info('Email schedule ran', {
      scheduleId: id,
      sent: result.sent,
      failed: result.failed,
      total: emails.length,
    });
  } catch (err) {
    logger.error('Email schedule run failed', { scheduleId: id, error: err.message });
  }
}

/**
 * Validate cron expression (node-cron: 5 fields = min hour day month weekday, or 6 with second).
 */
function isValidCronExpression(expr) {
  return typeof expr === 'string' && cron.validate(expr.trim());
}

/**
 * Register one schedule with node-cron.
 */
function registerSchedule(schedule) {
  const { id, cronExpression, isActive } = schedule;
  if (!isActive) return;

  if (!cron.validate(cronExpression)) {
    logger.warn('Invalid cron expression, schedule not started', { scheduleId: id, cronExpression });
    return;
  }

  const task = cron.schedule(cronExpression, () => runSchedule(schedule), { scheduled: true });
  scheduledTasks.set(id, task);
  logger.info('Email schedule registered', { scheduleId: id, cronExpression });
}

function unregisterSchedule(scheduleId) {
  const task = scheduledTasks.get(scheduleId);
  if (task) {
    task.stop();
    scheduledTasks.delete(scheduleId);
    logger.info('Email schedule unregistered', { scheduleId });
  }
}

/**
 * Load all active schedules from DB and register them with node-cron.
 */
export async function startEmailScheduler() {
  const schedules = await prisma.emailSchedule.findMany({
    where: { isActive: true },
    include: { exam: true },
  });

  for (const schedule of schedules) {
    registerSchedule(schedule);
  }
  logger.info('Email scheduler started', { count: scheduledTasks.size });
}

/**
 * Stop all scheduled cron tasks.
 */
export function stopEmailScheduler() {
  for (const [id, task] of scheduledTasks) {
    task.stop();
  }
  scheduledTasks.clear();
  logger.info('Email scheduler stopped');
}

/**
 * Call after creating a new EmailSchedule.
 */
export function addSchedule(schedule) {
  if (schedule.isActive) registerSchedule(schedule);
}

/**
 * Call after updating an EmailSchedule.
 */
export function updateSchedule(schedule) {
  unregisterSchedule(schedule.id);
  if (schedule.isActive) registerSchedule(schedule);
}

/**
 * Call after deleting or deactivating a schedule.
 */
export function removeSchedule(scheduleId) {
  unregisterSchedule(scheduleId);
}

/**
 * Run a schedule once immediately ("Send now").
 */
export async function runScheduleNow(scheduleId) {
  const schedule = await prisma.emailSchedule.findUnique({
    where: { id: scheduleId },
    include: { exam: true },
  });
  if (!schedule) return null;
  await runSchedule(schedule);
  return schedule;
}

export { isValidCronExpression };
