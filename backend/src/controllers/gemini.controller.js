import { ApiError } from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import * as geminiService from '../services/gemini.service.js';

/**
 * POST /api/v1/ai/generate-questions
 * Body: { topic, subject?, count?, questionType?, difficultyLevel? }
 * Instructor/admin only.
 */
export const generateQuestions = asyncHandler(async (req, res) => {
  const { topic, subject, count, questionType, difficultyLevel } = req.body;
  if (!topic || typeof topic !== 'string' || !topic.trim()) {
    throw new ApiError(400, 'topic is required');
  }
  const allowedTypes = ['multiple_choice', 'true_false', 'short_answer', 'essay', 'code'];
  const type = questionType && allowedTypes.includes(questionType) ? questionType : 'multiple_choice';
  const numCount = Math.min(Math.max(Number(count) || 5, 1), 20);

  try {
    const questions = await geminiService.generateQuestions({
      topic: topic.trim(),
      subject: subject?.trim?.(),
      count: numCount,
      questionType: type,
      difficultyLevel: difficultyLevel != null ? Number(difficultyLevel) : undefined,
    });
    res.status(200).json({
      success: true,
      data: { questions },
      message: `Generated ${questions.length} question(s)`,
    });
  } catch (err) {
    if (err.code === 'GEMINI_NOT_CONFIGURED') {
      throw new ApiError(503, 'AI service is not configured. Set GEMINI_API_KEY in environment.');
    }
    throw new ApiError(502, err.message || 'Failed to generate questions');
  }
});

/**
 * POST /api/v1/ai/generate-exam-outline
 * Body: { title?, topic?, questionCount?, mixOfTypes? }
 * Instructor/admin only.
 */
export const generateExamOutline = asyncHandler(async (req, res) => {
  const { title, topic, questionCount, mixOfTypes } = req.body;
  const count = Math.min(Math.max(Number(questionCount) || 10, 1), 50);

  try {
    const outline = await geminiService.generateExamOutline({
      title: title?.trim?.(),
      topic: topic?.trim?.(),
      questionCount: count,
      mixOfTypes: Array.isArray(mixOfTypes) ? mixOfTypes : undefined,
    });
    res.status(200).json({
      success: true,
      data: outline,
      message: 'Exam outline generated',
    });
  } catch (err) {
    if (err.code === 'GEMINI_NOT_CONFIGURED') {
      throw new ApiError(503, 'AI service is not configured. Set GEMINI_API_KEY in environment.');
    }
    throw new ApiError(502, err.message || 'Failed to generate exam outline');
  }
});

/**
 * POST /api/v1/ai/chat
 * Body: { prompt }
 * Free-form instructor request (e.g. "Suggest 5 MCQ on React").
 */
export const chat = asyncHandler(async (req, res) => {
  const { prompt } = req.body;
  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    throw new ApiError(400, 'prompt is required');
  }

  try {
    const text = await geminiService.generateCustom(prompt.trim());
    res.status(200).json({
      success: true,
      data: { response: text },
      message: 'Response generated',
    });
  } catch (err) {
    if (err.code === 'GEMINI_NOT_CONFIGURED') {
      throw new ApiError(503, 'AI service is not configured. Set GEMINI_API_KEY in environment.');
    }
    throw new ApiError(502, err.message || 'Failed to generate response');
  }
});
