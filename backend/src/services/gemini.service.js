import { GoogleGenAI } from '@google/genai';

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const QUESTION_TYPES = ['multiple_choice', 'true_false', 'short_answer', 'essay', 'code'];

/**
 * Get Gemini client. Throws if GEMINI_API_KEY is missing.
 */
function getClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    console.error('GEMINI_API_KEY check:', {
      GEMINI_API_KEY: process.env.GEMINI_API_KEY ? 'SET (length: ' + process.env.GEMINI_API_KEY.length + ')' : 'NOT SET',
      GOOGLE_API_KEY: process.env.GOOGLE_API_KEY ? 'SET' : 'NOT SET',
    });
    const err = new Error('Gemini API key not configured. Set GEMINI_API_KEY or GOOGLE_API_KEY in .env');
    err.code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }
  return new GoogleGenAI({ apiKey });
}

/**
 * Call Gemini generateContent and return text. Handles SDK response shape.
 */
async function generateText(ai, prompt) {
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
  });
  const text = response?.text ?? response?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  if (!text) {
    throw new Error('Gemini returned empty response');
  }
  return text;
}

/**
 * Generate exam questions for a topic. Returns array of question suggestions.
 * @param {Object} opts - topic, subject, count, questionType, difficultyLevel (optional)
 */
export async function generateQuestions(opts) {
  const { topic, subject, count = 5, questionType = 'multiple_choice', difficultyLevel } = opts;
  const ai = getClient();
  const typeLabel = questionType.replace(/_/g, ' ');
  const difficulty = difficultyLevel != null ? ` at difficulty level ${difficultyLevel} (1-5)` : '';

  const prompt = `You are an expert exam question writer. Generate exactly ${count} ${typeLabel} questions${difficulty} on the topic: "${topic}"${subject ? ` (subject: ${subject})` : ''}.

Use Markdown formatting in all text:
- questionText: use **bold**, *italic*, lists, \`code\`, and block structure where helpful (e.g. for code questions use \`\`\`code blocks\`\`\`).
- options (if any): keep option text clear; you may use markdown inside options (e.g. **Key term**).

Return a valid JSON array only, no other text. Each object must have:
- questionText (string, markdown formatted)
- questionType ("${questionType}")
- difficultyLevel (number 1-5, optional)
- points (number, default 1)
- options (array of strings, only for multiple_choice or true_false)
- correctAnswer (for MCQ: string or { "value": "optionLetter" }; for true_false: true/false; for short_answer/essay/code: string or sample answer in markdown if needed)

Example shape for multiple_choice:
{ "questionText": "What is the **time complexity** of binary search?", "questionType": "multiple_choice", "difficultyLevel": 2, "points": 1, "options": ["O(n)", "O(log n)", "O(n²)", "O(1)"], "correctAnswer": "B" }

Output only the JSON array.`;

  const text = await generateText(ai, prompt);
  const cleaned = text.replace(/^[\s\S]*?\[/, '[').replace(/\][\s\S]*$/s, ']');
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    parsed = JSON.parse(text.replace(/```json?\s*/g, '').replace(/```/g, '').trim());
  }
  if (!Array.isArray(parsed)) {
    throw new Error('Gemini did not return a valid questions array');
  }
  return parsed.slice(0, Math.min(count, 20));
}

/**
 * Generate an exam outline / structure suggestion (title, description, question mix).
 * @param {Object} opts - title, topic, questionCount, mixOfTypes (optional array e.g. ['multiple_choice','short_answer'])
 */
export async function generateExamOutline(opts) {
  const { title, topic, questionCount = 10, mixOfTypes } = opts;
  const ai = getClient();
  const typesHint = Array.isArray(mixOfTypes) && mixOfTypes.length
    ? `Prefer these question types: ${mixOfTypes.join(', ')}.`
    : 'Suggest a mix of multiple_choice, short_answer, and optionally essay or code.';

  const prompt = `You are an exam design expert. Suggest an exam structure (outline) for instructors.

Title or theme: ${title || 'General exam'}
Topic: ${topic || 'General'}
Total questions: ${questionCount}
${typesHint}

Return a valid JSON object only, no other text, with:
- title (string)
- description (string, 1-2 sentences)
- suggestedQuestions (array of objects with: type, count, description)
  e.g. [ { "type": "multiple_choice", "count": 5, "description": "Basic concepts" }, { "type": "short_answer", "count": 3, "description": "Definitions" } ]

Output only the JSON object.`;

  const text = await generateText(ai, prompt);
  const cleaned = text.replace(/^[\s\S]*?\{/, '{').replace(/\}[\s\S]*$/s, '}');
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    parsed = JSON.parse(text.replace(/```json?\s*/g, '').replace(/```/g, '').trim());
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Gemini did not return a valid exam outline object');
  }
  return parsed;
}

/**
 * Free-form prompt for instructors (e.g. "Suggest 5 MCQ on React hooks").
 * @param {string} prompt - User prompt
 */
export async function generateCustom(prompt) {
  const ai = getClient();
  const system = 'You are an assistant for instructors creating exams. Be concise and return structured suggestions when asked for questions (e.g. JSON or clear list).';
  const fullPrompt = `${system}\n\nInstructor request:\n${prompt}`;
  return generateText(ai, fullPrompt);
}

/**
 * Generate mock test questions for students. Uses subject and optional study materials.
 * @param {Object} opts - subject, materials? (string), questionCount? (default 10)
 * @returns {Promise<Array>} Array of { questionText, questionType, difficultyLevel, points, options?, correctAnswer }
 */
export async function generateMockTestQuestions(opts) {
  const { subject, materials, questionCount = 10 } = opts;
  if (!subject || typeof subject !== 'string' || !subject.trim()) {
    throw new Error('subject is required');
  }
  const ai = getClient();
  const count = Math.min(Math.max(Number(questionCount) || 10, 5), 25);
  const materialsSection = materials && String(materials).trim()
    ? `\n\nStudy materials (use these to base your questions on):\n---\n${String(materials).trim()}\n---\n`
    : '\n\nGenerate questions based on general knowledge of the subject.\n';

  const prompt = `You are an expert exam question writer. Generate a mock test for a student.

Subject: ${subject.trim()}${materialsSection}

Generate exactly ${count} questions. Use a mix: mostly multiple_choice (at least 70%), and 1-3 short_answer or true_false if appropriate.
Use Markdown in questionText: **bold**, *italic*, \`code\`, lists where helpful.

Return a valid JSON array only, no other text. Each object must have:
- questionText (string, markdown)
- questionType ("multiple_choice" | "true_false" | "short_answer" only)
- difficultyLevel (number 1-5, optional)
- points (number, default 1)
- options (array of strings, required for multiple_choice and true_false)
- correctAnswer (for MCQ: option letter "A","B","C","D"; for true_false: true or false; for short_answer: string)

Example multiple_choice:
{ "questionText": "What is the **time complexity** of binary search?", "questionType": "multiple_choice", "difficultyLevel": 2, "points": 1, "options": ["O(n)", "O(log n)", "O(n²)", "O(1)"], "correctAnswer": "B" }

Output only the JSON array.`;

  const text = await generateText(ai, prompt);
  const cleaned = text.replace(/^[\s\S]*?\[/, '[').replace(/\][\s\S]*$/s, ']');
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    parsed = JSON.parse(text.replace(/```json?\s*/g, '').replace(/```/g, '').trim());
  }
  if (!Array.isArray(parsed)) {
    throw new Error('Gemini did not return a valid questions array');
  }
  return parsed.slice(0, Math.min(count, 25));
}

/**
 * Grade a single essay / short-answer / code answer against a rubric using Gemini.
 *
 * @param {Object} opts
 * @param {string} opts.questionText - The question prompt (may include markdown)
 * @param {Array}  [opts.rubric]     - Array of { criterion, description, maxPoints }. If omitted, a single
 *                                     "Overall quality" criterion worth maxPoints is used.
 * @param {string} opts.studentAnswer - The student's response text
 * @param {number} opts.maxPoints     - Total points the question is worth (used when no rubric provided
 *                                     and as a sanity cap on the suggested total)
 * @param {string} [opts.sampleAnswer] - Optional reference / model answer to anchor grading
 *
 * @returns {Promise<{
 *   suggestedPoints: number,
 *   maxPoints: number,
 *   suggestedFeedback: string,
 *   perCriterionScores: Array<{ criterion: string, points: number, maxPoints: number, reasoning: string }>,
 *   confidence: number,
 *   model: string,
 *   rawResponse: string
 * }>}
 */
export async function gradeEssayAnswer(opts) {
  const { questionText, rubric, studentAnswer, maxPoints, sampleAnswer } = opts;
  if (!questionText || typeof questionText !== 'string') {
    throw new Error('questionText is required');
  }
  if (typeof studentAnswer !== 'string') {
    throw new Error('studentAnswer must be a string');
  }
  const totalMax = Number(maxPoints);
  if (!Number.isFinite(totalMax) || totalMax <= 0) {
    throw new Error('maxPoints must be a positive number');
  }

  // Normalize rubric: if none provided, treat the whole question as one criterion.
  const effectiveRubric = Array.isArray(rubric) && rubric.length > 0
    ? rubric.map((c) => ({
        criterion: String(c.criterion || 'Criterion'),
        description: String(c.description || ''),
        maxPoints: Number(c.maxPoints) || 0,
      })).filter((c) => c.maxPoints > 0)
    : [{ criterion: 'Overall quality', description: 'Correctness, clarity, completeness.', maxPoints: totalMax }];

  // Sanity check: rubric totals must add up to maxPoints (within rounding). If not, rescale.
  const rubricSum = effectiveRubric.reduce((s, c) => s + c.maxPoints, 0);
  if (rubricSum > 0 && Math.abs(rubricSum - totalMax) > 0.01) {
    const k = totalMax / rubricSum;
    effectiveRubric.forEach((c) => { c.maxPoints = Math.round(c.maxPoints * k * 100) / 100; });
  }

  const ai = getClient();
  const rubricBlock = effectiveRubric
    .map((c, i) => `${i + 1}. **${c.criterion}** (max ${c.maxPoints} points): ${c.description}`)
    .join('\n');
  const sampleBlock = sampleAnswer && String(sampleAnswer).trim()
    ? `\n\nReference / sample answer (for your eyes only — do not penalize for wording differences):\n---\n${String(sampleAnswer).trim()}\n---`
    : '';

  const prompt = `You are an experienced exam grader. Grade the student's answer strictly against the rubric.

Question:
---
${questionText}
---

Rubric:
${rubricBlock}
${sampleBlock}

Student's answer:
---
${studentAnswer || '(empty)'}
---

Grading rules:
- Award points per criterion, never exceeding that criterion's max.
- Be fair but consistent. Reward partial understanding.
- If the answer is empty or off-topic, award 0 and explain why.
- "confidence" reflects how certain you are in the grade (0.0 - 1.0). Lower it for ambiguous answers, novel approaches, or rubric items you cannot fully verify.
- "suggestedFeedback" should be 1-3 sentences addressed to the student, mentioning what was good and what to improve.
- Per-criterion "reasoning" should be 1-2 sentences quoting or referencing the answer.

Return a single valid JSON object only, no other text:
{
  "perCriterionScores": [
    { "criterion": "<exact criterion name>", "points": <number>, "maxPoints": <number>, "reasoning": "<1-2 sentences>" }
  ],
  "suggestedPoints": <number, sum of per-criterion points, capped at ${totalMax}>,
  "suggestedFeedback": "<1-3 sentences to student>",
  "confidence": <number 0.0 - 1.0>
}

Output only the JSON object.`;

  const text = await generateText(ai, prompt);

  // Strip code fences / leading prose, parse defensively.
  const cleaned = text.replace(/^[\s\S]*?\{/, '{').replace(/\}[\s\S]*$/s, '}');
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    parsed = JSON.parse(text.replace(/```json?\s*/g, '').replace(/```/g, '').trim());
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Gemini did not return a valid grading object');
  }

  // Normalize + clamp.
  const perCriterionScores = Array.isArray(parsed.perCriterionScores) ? parsed.perCriterionScores : [];
  const normalizedScores = effectiveRubric.map((rc) => {
    const match = perCriterionScores.find((s) => String(s?.criterion || '').toLowerCase() === rc.criterion.toLowerCase());
    const raw = Number(match?.points);
    const points = Number.isFinite(raw) ? Math.max(0, Math.min(rc.maxPoints, raw)) : 0;
    return {
      criterion: rc.criterion,
      points,
      maxPoints: rc.maxPoints,
      reasoning: String(match?.reasoning || '').slice(0, 1000),
    };
  });

  const summed = normalizedScores.reduce((s, c) => s + c.points, 0);
  // Trust the sum of clamped per-criterion scores over the model's reported total.
  const suggestedPoints = Math.max(0, Math.min(totalMax, Math.round(summed * 100) / 100));

  const rawConfidence = Number(parsed.confidence);
  const confidence = Number.isFinite(rawConfidence) ? Math.max(0, Math.min(1, rawConfidence)) : 0.5;

  return {
    suggestedPoints,
    maxPoints: totalMax,
    suggestedFeedback: String(parsed.suggestedFeedback || '').slice(0, 2000),
    perCriterionScores: normalizedScores,
    confidence,
    model: GEMINI_MODEL,
    rawResponse: text,
  };
}

export { QUESTION_TYPES, GEMINI_MODEL };
