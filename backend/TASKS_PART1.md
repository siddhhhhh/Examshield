# ExamShield Backend — Part 1: Foundation, Exam Setup & Reporting

**Owner:** Partner 1  
**Theme:** DB foundation, question banks, exams, accommodations, grading, reporting, role middleware, env/logging.

---

## Goal

Instructor/admin can create question banks, questions, and exams; manage accommodations; and see grading and reports. The database function `is_exam_active` and role middleware are in place so Part 2 (exam-taking flow) can run.

**You do not depend on Part 2.** Part 2 depends on you for `is_exam_active` and exam/question data.

---

## 1. Task List (with implementation details)

### 1.1 Database & infra

| # | Feature | How to implement |
|---|--------|-------------------|
| 1 | **PostgreSQL function `is_exam_active(examId, studentId)`** | Add in a Prisma migration (raw SQL) or a one-off SQL script. Function returns boolean: exam exists, `isPublished = true`, `now()` between `startTime` and `endTime` (or end + grace/extension for that student), and student has not exceeded `maxAttempts` completed attempts. Optionally consider approved accommodation window. |
| 2 | **Prisma migrations (optional)** | If not using `db push`, create migrations for schema changes and for the `is_exam_active` function so the DB is versioned and deployable. |

### 1.2 Auth & users

| # | Feature | How to implement |
|---|--------|-------------------|
| 5 | **Role-based middleware** | Add e.g. `requireRole('admin')` or `requireRoles(['admin','instructor'])` that checks `req.user.role` after `verifyJWT`. Use on admin/instructor-only routes. (Features 3–4 auth/users CRUD are already done.) |

### 1.3 Question banks & questions

| # | Feature | How to implement |
|---|--------|-------------------|
| 6 | **QuestionBank CRUD** | Routes: `GET/POST /api/v1/question-banks`, `GET/PATCH/DELETE /api/v1/question-banks/:id`. Controller uses Prisma `questionBank.findMany/create/update/delete`; filter by `createdById` for non-admins. Validate name, optional description. |
| 7 | **List questions in a bank** | `GET /api/v1/question-banks/:id/questions` — Prisma `questions.findMany({ where: { questionBankId } })` with optional pagination and filters (type, difficulty). |
| 8 | **Questions CRUD** | `GET/POST /api/v1/questions` (POST with `questionBankId`), `GET/PATCH/DELETE /api/v1/questions/:id`. Validate questionText, questionType, optional difficultyLevel, points, options (for MCQ), correctAnswer. Ensure question belongs to a bank the user owns (or admin). |
| 9 | **Publish / unpublish question bank** | `PATCH /api/v1/question-banks/:id` with body `{ isPublished: true \| false }`. Only creator or admin. |

### 1.4 Exams

| # | Feature | How to implement |
|---|--------|-------------------|
| 10 | **Exam CRUD** | Routes: `GET/POST /api/v1/exams`, `GET/PATCH/DELETE /api/v1/exams/:id`. Prisma Exam create/update with title, description, durationMinutes, startTime, endTime, gracePeriodMinutes, randomizeQuestions, randomizeOptions, passingScore, maxAttempts, settings. Restrict to creator or admin. |
| 11 | **Attach questions to exam** | `POST /api/v1/exams/:examId/questions` — body: array of `{ questionId, orderIndex, pointsOverride? }`. Create/update ExamQuestion rows; ensure questionIds exist and user has access. |
| 12 | **List exam questions** | `GET /api/v1/exams/:examId/questions` — return ExamQuestion with nested Question (without correctAnswer for students; with correctAnswer for instructors when needed for grading). |
| 13 | **Publish / unpublish exam** | `PATCH /api/v1/exams/:id` with `{ isPublished: true \| false }`. Only when exam has questions; optionally validate window. |

### 1.5 Accommodations

| # | Feature | How to implement |
|---|--------|-------------------|
| 14 | **Request accommodation** | `POST /api/v1/exams/:examId/accommodations` — body: accommodationType, timeExtensionMinutes, specialRequirements. Create AccommodationRequest for `req.user.id` (student), status pending. |
| 15 | **List my accommodation requests** | `GET /api/v1/accommodations` (student) — filter by studentId = req.user.id. Optional `GET /api/v1/exams/:examId/accommodations` for admins. |
| 16 | **Approve / deny accommodation** | `PATCH /api/v1/accommodations/:id` — body: `{ status: 'approved' \| 'denied', notes? }`. Only admin/instructor; set approvedById, approvedAt. |

**Note:** Feature 17 (apply accommodation on attempt start) is implemented by **Part 2** in their start_attempt logic (they read AccommodationRequest and set timeExtensionsMinutes). You only provide the accommodation APIs above.

### 1.6 Grading & scores

| # | Feature | How to implement |
|---|--------|-------------------|
| 46 | **Auto-grade objective questions** | After submit (triggered by Part 2 or a job): for each StudentAnswer where question has correctAnswer (e.g. MCQ), compare answerData/correctAnswer; set isCorrect, pointsAwarded. Update attempt.score, maxScore, percentage; set status = graded. Can be a job or webhook called when attempt is submitted. |
| 47 | **Manual grading (essay/code)** | PATCH endpoint for instructor to set pointsAwarded, feedback, isCorrect for a StudentAnswer; recalc attempt totals. |
| 48 | **Get attempt result** | `GET /api/v1/attempts/:attemptId/result` — return score, maxScore, percentage, status, per-answer feedback (for owner after graded). Agree with Part 2 who owns this route if needed. |

### 1.7 Reporting & analytics

| # | Feature | How to implement |
|---|--------|-------------------|
| 49 | **Exam statistics** | `GET /api/v1/exams/:examId/statistics` — from ExamStatistics or computed: totalAttempts, completedAttempts, averageScore, medianScore, passRate, syncFailures, integrityFlags. Update ExamStatistics in a job after submit or on-demand. |
| 50 | **Completion & reliability report** | Same or separate: completion rate (completed / total), count of recovery events (resumes, connection events), count of sync failures. Filter by date range if needed. |
| 51 | **Question statistics** | `GET /api/v1/exams/:examId/question-statistics` — per-question correctAttempts, totalAttempts, averageTimeSeconds, difficultyIndex. Populate QuestionStatistics in grading job or batch. |
| 52 | **Student score list** | `GET /api/v1/exams/:examId/scores` — list attempts with student id/name, score, percentage, status, submittedAt (admin/instructor only). |

### 1.8 Security

| # | Feature | How to implement |
|---|--------|-------------------|
| 56 | **Validate exam/question bank ownership** | For create/update/delete of Exam or QuestionBank, ensure createdById === req.user.id or req.user.role is admin. Middleware or in each controller. |

### 1.9 Infrastructure

| Item | How to implement |
|------|-------------------|
| **Structured logging** | Use `src/utils/logger.js` in your controllers: log request id (from middleware if you add it), resource id, userId, and outcome (success/fail). Optionally add request-id middleware (UUID). |
| **Environment validation** | On startup in `src/index.js`: assert required env vars (e.g. DATABASE_URL, JWT_SECRET, REFRESH_TOKEN_SECRET). If Redis is required for production, assert REDIS_URL or REDIS_HOST. Exit with a clear message if missing. |

---

## 2. Files to create or edit

| File | Action | Description |
|------|--------|-------------|
| `prisma/migrations/` | Create | New migration with raw SQL for `is_exam_active(examId, studentId)` (or one-off SQL script run manually). |
| `src/middlewares/role.middleware.js` | Create | requireRole / requireRoles that check req.user.role after verifyJWT. |
| `src/controllers/questionBank.controller.js` | Create | QuestionBank CRUD + list questions in bank. |
| `src/controllers/question.controller.js` | Create | Questions CRUD. |
| `src/controllers/exam.controller.js` | Create | Exam CRUD, attach/list questions, publish. |
| `src/controllers/accommodation.controller.js` | Create | Request, list, approve/deny accommodations. |
| `src/controllers/grading.controller.js` | Create | Auto-grade logic, manual grade PATCH, get result. |
| `src/controllers/reporting.controller.js` | Create | Or name it statistics.controller.js — exam stats, completion report, question stats, scores. |
| `src/routes/questionBank.routes.js` | Create | Mount question-bank routes. |
| `src/routes/question.routes.js` | Create | Mount question routes. |
| `src/routes/exam.routes.js` | Create | Mount exam routes. |
| `src/routes/accommodation.routes.js` | Create | Mount accommodation routes. |
| `src/routes/grading.routes.js` | Create | Or under exam.routes — manual grade, get result. |
| `src/routes/reporting.routes.js` | Create | Or under exam.routes — statistics and scores. |
| `src/app.js` | Edit | Register your routes under `/api/v1/question-banks`, `/api/v1/questions`, `/api/v1/exams`, `/api/v1/accommodations`, and grading/reporting. **Comment: "Part 1 routes"** so merges with Part 2 are clear. |
| `src/index.js` | Edit | Add env validation at startup (optional but recommended). |

---

## 3. Routes you own (register in app.js)

| Method | Path | Purpose |
|--------|------|---------|
| GET, POST | /api/v1/question-banks | List, create question banks |
| GET, PATCH, DELETE | /api/v1/question-banks/:id | Get, update, delete question bank |
| GET | /api/v1/question-banks/:id/questions | List questions in bank |
| GET, POST | /api/v1/questions | List, create questions |
| GET, PATCH, DELETE | /api/v1/questions/:id | Get, update, delete question |
| GET, POST | /api/v1/exams | List, create exams |
| GET, PATCH, DELETE | /api/v1/exams/:id | Get, update, delete exam (incl. publish) |
| GET, POST | /api/v1/exams/:examId/questions | List / attach exam questions |
| POST | /api/v1/exams/:examId/accommodations | Request accommodation |
| GET | /api/v1/accommodations | List my accommodation requests |
| GET | /api/v1/exams/:examId/accommodations | List accommodations for exam (admin) |
| PATCH | /api/v1/accommodations/:id | Approve/deny accommodation |
| GET | /api/v1/exams/:examId/statistics | Exam statistics |
| GET | /api/v1/exams/:examId/question-statistics | Question statistics |
| GET | /api/v1/exams/:examId/scores | Student score list |
| PATCH | /api/v1/answers/:id | Manual grading (pointsAwarded, feedback, isCorrect) |
| GET | /api/v1/attempts/:attemptId/result | Get attempt result (agree with Part 2 if they prefer to own this) |

Use `verifyJWT` and your `requireRole` / `requireRoles` on admin/instructor routes. Use `verifyJWT` only on student routes (e.g. list my accommodations, request accommodation).

---

## 4. Handoff to Part 2

After you merge, Part 2 will rely on:

1. **`is_exam_active`** in the DB — so their start_attempt works.
2. **Exam and ExamQuestion data** — Part 2 reads via Prisma for "get questions for attempt"; no need to call your HTTP API.
3. **AccommodationRequest** — Part 2 reads in start_attempt to set timeExtensionsMinutes on ExamAttempt.

You do not need to call any Part 2 APIs.

---

## 5. Avoiding merge conflicts

- **app.js:** Add your route blocks in one place and add a comment `// ---- Part 1 routes ----` so Part 2 can add their block below.
- **Prisma schema:** Do not change the schema (it is already complete). If you must add a field, coordinate with Part 2.
- **Grading / result:** Agree with Part 2 who implements `GET /api/v1/attempts/:attemptId/result` (you or them). If you do it, your grading controller uses Prisma to fetch attempt + answers.

---

## 6. Integration order

1. Implement and merge **is_exam_active** first so Part 2’s start_attempt works as soon as they need it.
2. Then implement question banks, questions, exams, accommodations, grading, and reporting in any order.
3. When merging with Part 2, only app.js will have both route blocks; keep yours under a clear "Part 1" comment.
