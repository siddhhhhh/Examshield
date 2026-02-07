import prisma from '../db/connection.js';
import { logger } from '../utils/logger.js';

/**
 * Generate a comprehensive exam summary from audit logs and attempt data
 * @param {string} examId
 * @param {string} attemptId - The attempt that triggered the summary generation
 * @returns {Promise<import('@prisma/client').ExamSummary>}
 */
export async function generateExamSummary(examId, attemptId) {
  try {
    const exam = await prisma.exam.findUnique({
      where: { id: examId },
      include: {
        attempts: {
          include: {
            auditLogs: true,
            syncQueue: true,
            connections: true,
            violations: true,
          },
        },
      },
    });

    if (!exam) {
      throw new Error(`Exam ${examId} not found`);
    }

    const attempts = exam.attempts || [];
    const totalAttempts = attempts.length;
    const completedAttempts = attempts.filter((a) => 
      ['submitted', 'auto_submitted', 'graded'].includes(a.status)
    ).length;
    const inProgressAttempts = attempts.filter((a) => a.status === 'in_progress').length;

    // Calculate scores
    const completedWithScores = attempts.filter((a) => 
      ['submitted', 'auto_submitted', 'graded'].includes(a.status) && a.percentage != null
    );
    const scores = completedWithScores.map((a) => {
      const pct = a.percentage;
      return typeof pct === 'object' && pct && typeof pct.toNumber === 'function' 
        ? pct.toNumber() 
        : Number(pct) || 0;
    });

    const averageScore = scores.length > 0
      ? scores.reduce((sum, s) => sum + s, 0) / scores.length
      : null;
    
    const sortedScores = [...scores].sort((a, b) => a - b);
    const medianScore = sortedScores.length > 0
      ? sortedScores.length % 2 === 0
        ? (sortedScores[sortedScores.length / 2 - 1] + sortedScores[sortedScores.length / 2]) / 2
        : sortedScores[Math.floor(sortedScores.length / 2)]
      : null;

    const passScore = exam.passingScore 
      ? (typeof exam.passingScore === 'object' && exam.passingScore && typeof exam.passingScore.toNumber === 'function'
          ? exam.passingScore.toNumber()
          : Number(exam.passingScore))
      : null;
    const passRate = passScore != null && completedAttempts > 0
      ? (scores.filter((s) => s >= passScore).length / completedAttempts) * 100
      : null;

    const completionRate = totalAttempts > 0
      ? (completedAttempts / totalAttempts) * 100
      : null;

    // Count system reliability metrics
    let recoveryEvents = 0;
    let syncFailures = 0;
    let integrityViolations = 0;
    let connectionIssues = 0;

    const auditLogSummary = {
      totalEvents: 0,
      eventTypes: {},
      averageEventsPerAttempt: 0,
    };

    for (const attempt of attempts) {
      // Count recovery events (session_resume, checkpoint_save)
      const recoveryCount = attempt.auditLogs?.filter((log) => 
        ['session_resume', 'checkpoint_save'].includes(log.eventType)
      ).length || 0;
      recoveryEvents += recoveryCount;

      // Count sync failures
      const failedSyncs = attempt.syncQueue?.filter((sq) => sq.status === 'failed').length || 0;
      syncFailures += failedSyncs;

      // Count integrity violations
      const violations = attempt.violations?.length || 0;
      integrityViolations += violations;

      // Count connection issues
      const connections = attempt.connections?.filter((c) => 
        c.eventType === 'disconnect' || c.eventType === 'reconnect'
      ).length || 0;
      connectionIssues += connections;

      // Audit log summary
      const logs = attempt.auditLogs || [];
      auditLogSummary.totalEvents += logs.length;
      for (const log of logs) {
        auditLogSummary.eventTypes[log.eventType] = 
          (auditLogSummary.eventTypes[log.eventType] || 0) + 1;
      }
    }

    auditLogSummary.averageEventsPerAttempt = totalAttempts > 0
      ? auditLogSummary.totalEvents / totalAttempts
      : 0;

    // System reliability metrics
    const systemReliabilityMetrics = {
      syncSuccessRate: totalAttempts > 0
        ? ((totalAttempts - syncFailures) / totalAttempts) * 100
        : 100,
      averageRecoveryEventsPerAttempt: totalAttempts > 0
        ? recoveryEvents / totalAttempts
        : 0,
      integrityViolationRate: totalAttempts > 0
        ? (integrityViolations / totalAttempts) * 100
        : 0,
      connectionStabilityRate: totalAttempts > 0
        ? ((totalAttempts - connectionIssues) / totalAttempts) * 100
        : 100,
    };

    // Create or update summary
    const existing = await prisma.examSummary.findUnique({
      where: { examId },
    });

    const summaryData = {
      attemptId,
      completionRate,
      averageScore,
      medianScore,
      passRate,
      totalAttempts,
      completedAttempts,
      inProgressAttempts,
      recoveryEvents,
      syncFailures,
      integrityViolations,
      connectionIssues,
      auditLogSummary,
      systemReliabilityMetrics,
    };

    let summary;
    if (existing) {
      summary = await prisma.examSummary.update({
        where: { examId },
        data: summaryData,
      });
    } else {
      summary = await prisma.examSummary.create({
        data: {
          examId,
          ...summaryData,
        },
      });
    }

    logger.info('Exam summary generated', { examId, attemptId, summaryId: summary.id });
    return summary;
  } catch (error) {
    logger.error('Error generating exam summary', { examId, attemptId, error: error.message, stack: error.stack });
    throw error;
  }
}

/**
 * Get exam summary for an exam
 * @param {string} examId
 * @returns {Promise<import('@prisma/client').ExamSummary | null>}
 */
export async function getExamSummary(examId) {
  return prisma.examSummary.findUnique({
    where: { examId },
    include: {
      exam: {
        select: {
          id: true,
          title: true,
          startTime: true,
          endTime: true,
        },
      },
    },
  });
}
