import prisma from '../db/connection.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { logger } from '../utils/logger.js';

/** POST /api/v1/exams/:examId/accommodations - Request accommodation (student) */
export const requestAccommodation = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const { accommodationType, timeExtensionMinutes, specialRequirements } = req.body;
  const studentId = req.user.id;
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  const existing = await prisma.accommodationRequest.findFirst({
    where: { examId, studentId },
  });
  if (existing) throw new ApiError(400, 'Accommodation request already exists for this exam');
  const request = await prisma.accommodationRequest.create({
    data: {
      examId,
      studentId,
      accommodationType: accommodationType != null ? String(accommodationType) : 'general',
      timeExtensionMinutes: timeExtensionMinutes != null ? parseInt(timeExtensionMinutes, 10) : 0,
      specialRequirements: specialRequirements != null ? specialRequirements : {},
      status: 'pending',
    },
    include: {
      exam: { select: { id: true, title: true } },
      student: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Accommodation requested', { requestId, userId: studentId, resourceId: request.id });
  res.status(201).json(new ApiResponse(201, request, 'Accommodation request submitted'));
});

/** GET /api/v1/accommodations - List my accommodation requests (student) */
export const listMyAccommodations = asyncHandler(async (req, res) => {
  const studentId = req.user.id;
  const list = await prisma.accommodationRequest.findMany({
    where: { studentId },
    orderBy: { createdAt: 'desc' },
    include: {
      exam: { select: { id: true, title: true, startTime: true, endTime: true } },
    },
  });
  res.status(200).json(new ApiResponse(200, list, 'Success'));
});

/** GET /api/v1/exams/:examId/accommodations - List accommodations for exam (admin/instructor) */
export const listExamAccommodations = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (exam.createdById !== req.user.id && req.user.role !== 'admin') {
    throw new ApiError(403, 'Forbidden');
  }
  const list = await prisma.accommodationRequest.findMany({
    where: { examId },
    orderBy: { createdAt: 'desc' },
    include: {
      student: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  });
  res.status(200).json(new ApiResponse(200, list, 'Success'));
});

/** PATCH /api/v1/accommodations/:id - Approve/deny (admin/instructor) */
export const updateAccommodation = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, notes } = req.body;
  if (!status || !['approved', 'denied'].includes(status)) {
    throw new ApiError(400, 'status must be "approved" or "denied"');
  }
  const acc = await prisma.accommodationRequest.findUnique({
    where: { id },
    include: { exam: true },
  });
  if (!acc) throw new ApiError(404, 'Accommodation request not found');
  if (acc.exam.createdById !== req.user.id && req.user.role !== 'admin') {
    throw new ApiError(403, 'Forbidden');
  }
  const updated = await prisma.accommodationRequest.update({
    where: { id },
    data: {
      status,
      notes: notes != null ? String(notes) : null,
      approvedById: req.user.id,
      approvedAt: new Date(),
    },
    include: {
      exam: { select: { id: true, title: true } },
      student: { select: { id: true, firstName: true, lastName: true } },
    },
  });
  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Accommodation updated', { requestId, userId: req.user.id, resourceId: id, status });
  res.status(200).json(new ApiResponse(200, updated, 'Updated'));
});

/** POST /api/v1/exams/:examId/accommodations/assign - Directly assign time extension to student (admin/instructor) */
export const assignTimeExtension = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const { studentId, studentEmail, timeExtensionMinutes, notes } = req.body;
  
  if (timeExtensionMinutes == null) {
    throw new ApiError(400, 'timeExtensionMinutes is required');
  }
  
  if (!studentId && !studentEmail) {
    throw new ApiError(400, 'studentId or studentEmail is required');
  }
  
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw new ApiError(404, 'Exam not found');
  if (exam.createdById !== req.user.id && req.user.role !== 'admin') {
    throw new ApiError(403, 'Forbidden');
  }

  // Find student by ID or email
  let student;
  if (studentId) {
    student = await prisma.user.findUnique({ where: { id: studentId } });
  } else if (studentEmail) {
    student = await prisma.user.findUnique({ where: { email: studentEmail } });
  }
  
  if (!student) throw new ApiError(404, 'Student not found');
  if (student.role !== 'student') {
    throw new ApiError(400, 'User is not a student');
  }
  
  const actualStudentId = student.id;

  // Find existing accommodation or create new one
  let accommodation = await prisma.accommodationRequest.findFirst({
    where: { examId, studentId: actualStudentId },
  });

  if (accommodation) {
    accommodation = await prisma.accommodationRequest.update({
      where: { id: accommodation.id },
      data: {
        timeExtensionMinutes: parseInt(timeExtensionMinutes, 10),
        status: 'approved',
        approvedById: req.user.id,
        approvedAt: new Date(),
        notes: notes != null ? String(notes) : accommodation.notes,
      },
      include: {
        exam: { select: { id: true, title: true } },
        student: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
  } else {
    accommodation = await prisma.accommodationRequest.create({
      data: {
        examId,
        studentId: actualStudentId,
        accommodationType: 'time_extension',
        timeExtensionMinutes: parseInt(timeExtensionMinutes, 10),
        status: 'approved',
        approvedById: req.user.id,
        approvedAt: new Date(),
        notes: notes != null ? String(notes) : null,
      },
      include: {
        exam: { select: { id: true, title: true } },
        student: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
  }

  const requestId = req.id || req.headers['x-request-id'];
  logger.info('Time extension assigned', { requestId, userId: req.user.id, examId, studentId: actualStudentId, timeExtensionMinutes });
  res.status(200).json(new ApiResponse(200, accommodation, 'Time extension assigned'));
});