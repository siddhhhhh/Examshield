# ExamShield Backend — Part 2: Exam Taking, Sync & Integrity

**Owner:** Partner 2  
**Theme:** Attempt lifecycle, questions & timing, checkpoint, answers & sync, connection events, audit chain, integrity, Redis usage, student exam list, attempt ownership.

---

## Goal

Students can start, resume, and submit attempts; get questions in a deterministic order; save answers and checkpoints; sync after reconnect. Full audit chain and integrity violations are implemented. Redis is used for caching and optional locking where useful.

**You depend on Part 1 for:** (1) `is_exam_active` in the DB — you can stub it with `SELECT true AS active` until Part 1 merges. (2) Exam + ExamQuestion data — you read via Prisma. (3) AccommodationRequest — you read in start_attempt to set timeExtensionsMinutes.

---

## 1. Task List (with implementation details)

### 1.1 Attempt lifecycle

| # | Feature | How to implement |
|---|--------|-------------------|
| 18 | **Start attempt** | Ensure `is_exam_active` is defined (or stub). On start: set `serverStartTime = req.serverTime`, `allocatedDurationMinutes` from exam **plus approved time extension** (read approved AccommodationRequest for this student + exam and set timeExtensionsMinutes on ExamAttempt). Create first AuditLog with **real chain hash** (use audit service — see 1.7). |
| 19 | **Resume attempt (get in-progress)** | `GET /api/v1/attempts/in-progress?examId=:examId` or `GET /api/v1/exams/:examId/attempt` — Prisma findFirst where examId + studentId + status in_progress. Return attempt + checkpoint + remaining time so client can restore UI. Optional: cache in Redis (studentId+examId -> attemptId) with short TTL. |
| 20 | **Submit attempt** | Validate attempt belongs to req.user. Set serverSubmitTime; create audit log with **real hash** (replace SUBMIT_HASH). Optionally trigger auto-grading (Part 1) or mark for grading. Invalidate Redis caches for this attempt. |
| 21 | **Get attempt status** | `GET /api/v1/attempts/:attemptId` — return attempt (and optionally summary of answers) only for owner or admin. Used for resume and "already submitted" UI. |

### 1.2 Deterministic question delivery & timing

| # | Feature | How to implement |
|---|--------|-------------------|
| 22 | **Get questions for attempt** | `GET /api/v1/attempts/:attemptId/questions` — Load ExamQuestion for attempt's examId, join Questions. Seed: e.g. `seed = hash(attemptId + examId)`. Sort by deterministic shuffle (e.g. seeded PRNG or sort by hash(seed + questionId)). If exam.randomizeOptions, shuffle options per question with same seed. Return question payload **without correctAnswer**. Optional: cache in Redis (attempt_questions:attemptId) with TTL; invalidate on submit. |
| 23 | **Remaining time** | `GET /api/v1/attempts/:attemptId/time` — Compute end = serverStartTime + (allocatedDurationMinutes + timeExtensionsMinutes) * 60 seconds; apply grace (exam.gracePeriodMinutes) per policy; remaining = max(0, end - now()). Return `{ remainingSeconds, serverTime, expiresAt }`. Optional: short Redis cache TTL (5–10 s). |
| 24 | **Server time endpoint** | Optional `GET /api/v1/time` — return `{ serverTime: new Date().toISOString() }`. Or fold into remaining-time response. |
| 25 | **Auto-submit when time up** | Option A: Cron or scheduled job that finds attempts where status = in_progress and serverStartTime + duration has passed; set status = auto_submitted, serverSubmitTime = now. Option B: Check on every answer/checkpoint/heartbeat and submit if remaining <= 0. |

### 1.3 Checkpoint & session persistence

| # | Feature | How to implement |
|---|--------|-------------------|
| 26 | **Get checkpoint** | `GET /api/v1/attempts/:attemptId/checkpoint` — Ensure attempt is in_progress and studentId = req.user.id. Return lastCheckpointTime, checkpointData. Client uses this after refresh/crash to restore state. |
| 27 | **Save checkpoint** | `PUT /api/v1/attempts/:attemptId/checkpoint` — Body: `{ checkpointData }`. Update ExamAttempt.lastCheckpointTime = now(), checkpointData = body. Only owner, only in_progress. Append audit event "checkpoint_save" (real hash). Optionally run resume-count rule (see integrity). |
| 28 | **Resume flow** | Document for frontend: call "get in-progress attempt" then "get questions" then "get checkpoint" then "get time" in that order. |

### 1.4 Answers & incremental sync

| # | Feature | How to implement |
|---|--------|-------------------|
| 29 | **Save single answer (enhance existing)** | Keep `POST /api/answers` or move to `POST /api/v1/attempts/:attemptId/answers`. Accept answerText, answerData, version, optional clientTimestamp. Reject if version <= existing version for that attempt+question (409). Save to StudentAnswer; set savedAtClient from body or null. **Append AuditLog "answer_save"** with eventData { questionId, version }. Optionally enqueue to SyncQueue. |
| 30 | **Batch sync answers** | `POST /api/v1/attempts/:attemptId/sync` — Body: array of `{ questionId, answerText?, answerData?, version, clientTimestamp? }`. Sort by clientTimestamp then questionId. For each item: if version > stored version for that question, upsert StudentAnswer and append audit event. Return list of accepted/rejected (e.g. stale version). |
| 31 | **SyncQueue enqueue** | When client sends an answer (single or in batch), optionally insert into SyncQueue (operationType: "answer", payload: { questionId, answerText, answerData, version, clientTimestamp }, status: pending). |
| 32 | **SyncQueue processor** | Background job or on-demand: select SyncQueue rows for attempt where status = pending, order by createdAt. For each, apply same logic as save-answer (version check, write StudentAnswer, audit log); set status = completed, processedAt. On failure: status = failed, errorMessage, increment retryCount; cap retries and optionally create IntegrityViolation. Use **Redis distributed lock** (lock:sync:attemptId) so only one worker processes an attempt at a time; if Redis disabled, run single processor or use DB lock. |
| 33 | **Get synced answers for attempt** | `GET /api/v1/attempts/:attemptId/answers` — return all StudentAnswer for that attempt (owner or admin). |

### 1.5 Connection events & grace period

| # | Feature | How to implement |
|---|--------|-------------------|
| 34 | **Report disconnect** | `POST /api/v1/attempts/:attemptId/events` — Body: `{ eventType: 'disconnect', clientTimestamp? }`. Create ConnectionEvent (attemptId, eventType, disconnectedAt = now()). Optionally do not deduct from remaining time (grace). |
| 35 | **Report reconnect** | Same endpoint: `{ eventType: 'reconnect' }`. Update latest ConnectionEvent for this attempt: set reconnectedAt, durationSeconds. Optionally extend attempt by grace period once per attempt (configurable). |
| 36 | **Grace period in timing** | In remaining-time and auto-submit logic: use exam.gracePeriodMinutes so "hard" end is start + allocated + extensions + grace; or apply grace only after a disconnect. Document policy in constants. |

### 1.6 Audit log (tamper-proof chain)

| # | Feature | How to implement |
|---|--------|-------------------|
| 37 | **Audit log hash chain** | Create util/service: getNextAuditHash(attemptId, previousLogHash, eventType, eventData, serverTimestamp). Fetch previous log's logHash if not provided; compute hash = SHA256(prevHash + JSON.stringify(eventPayload)). Insert AuditLog with previousLogHash, logHash, eventType, eventData, serverTimestamp, optional clientTimestamp, ipAddress, userAgent. |
| 38 | **Emit audit events everywhere** | Call audit helper on: session_start (replace GENESIS), answer_save (single and batch), checkpoint_save, session_resume, sync_batch, submit (replace SUBMIT_HASH), connection disconnect/reconnect. Same event payload structure for replay. |
| 39 | **Verify audit chain** | `GET /api/v1/attempts/:attemptId/audit/verify` — Iterate AuditLogs in order; recompute hash from previous + payload; flag if any logHash does not match. Return { valid, firstBrokenIndex }. |
| 40 | **List audit log (replay)** | `GET /api/v1/attempts/:attemptId/audit` — return ordered AuditLog entries (owner or admin). |

### 1.7 Integrity violations & monitoring

| # | Feature | How to implement |
|---|--------|-------------------|
| 41 | **Create IntegrityViolation** | Central helper: create IntegrityViolation(attemptId, violationType, severity, details, autoDetected: true). Call when: resume count > N, sync failures > N, time gap between answers > threshold, duplicate submit, audit chain break, or client timestamp far in past/future. |
| 42 | **Resume-count rule** | On checkpoint or session_resume, count AuditLog events of type session_resume or checkpoint_save; if count > threshold (e.g. 10), create violation "excessive_resumes". |
| 43 | **Sync-failure rule** | When SyncQueue item hits max retries or status = failed, create violation "sync_failure" with details. |
| 44 | **List violations** | `GET /api/v1/attempts/:attemptId/violations` (owner or admin). `GET /api/v1/exams/:examId/violations` (admin) — all attempts under that exam. |
| 45 | **Review violation** | `PATCH /api/v1/violations/:id` — Body: reviewed: true, actionTaken?, notes. Only admin/instructor; set reviewedById, reviewedAt. Use Part 1’s role middleware (requireRole) if available. |

### 1.8 Student-facing exam list

| # | Feature | How to implement |
|---|--------|-------------------|
| 53 | **List exams available to me** | `GET /api/v1/exams/available` — Exams where isPublished, now between startTime and endTime (or with grace), and student has not exceeded maxAttempts. Join with attempt count per student. Optionally use is_exam_active per exam. |
| 54 | **My attempts for an exam** | `GET /api/v1/exams/:examId/my-attempts` — List ExamAttempt for this student + exam; return attemptNumber, status, serverStartTime, serverSubmitTime, score (if graded). |

### 1.9 Security & validation

| # | Feature | How to implement |
|---|--------|-------------------|
| 55 | **Validate attempt ownership** | Middleware: for any route with :attemptId, load attempt and ensure attempt.studentId === req.user.id or req.user.role is admin/instructor. Return 403 otherwise. |
| 57 | **Input validation** | Use express-validator on POST/PATCH bodies for attempt/answer routes: required fields, types, enums, string length, number ranges. Return 400 with details. |
| 58 | **Rate limiting** | Optional: rate limit per user or IP on auth and answer-submit. Use express-rate-limit or Redis (e.g. key ratelimit:answer:userId, INCR + EXPIRE). Return 429 when exceeded. |

### 1.10 Redis usage

| Use case | How to implement |
|----------|-------------------|
| **Cache questions for attempt** | Before computing order, check cacheGet(cacheKey('attempt_questions', attemptId)). If hit, return cached list (TTL 60–300 s). On miss, compute, then cacheSet. Invalidate on submit. |
| **Cache remaining time** | Optional short TTL (5–10 s) for attempt_time:attemptId. Recompute from DB when attempt just started or checkpoint/answer just saved. |
| **Cache in-progress attempt** | For resume: cache studentId+examId -> attemptId (TTL e.g. 60 s). Invalidate when attempt submitted. |
| **Rate limiting** | If Redis: sliding/fixed window per user (e.g. ratelimit:answer:userId). If disabled: in-memory express-rate-limit. |
| **Distributed lock for SyncQueue** | Before processing attempt's queue: SET lock:sync:attemptId &lt;token&gt; NX EX seconds. Process only if lock acquired; release with Lua (check token, DEL). |
| **Optional heartbeat** | On answer save or checkpoint: set last_seen:attemptId = now() with TTL. Useful for dashboards; not required for fairness. |

---

## 2. Files to create or edit

| File | Action | Description |
|------|--------|-------------|
| `src/controllers/attempt.controller.js` | **Extend** | Add resume, get status, checkpoint get/save, get questions, remaining time, connection events. Fix start: use accommodation lookup and real audit hash. Fix submit: real audit hash, invalidate caches. |
| `src/controllers/answer.controller.js` | **Extend** | Audit log on save, batch sync endpoint, optional SyncQueue enqueue. |
| `src/services/audit.service.js` | Create | getNextAuditHash, appendAuditLog (used by attempt and answer controllers). |
| `src/services/syncQueue.processor.js` | Create | Process pending SyncQueue items; use Redis lock if available. |
| `src/services/integrity.service.js` | Create | createViolation, resume-count check, sync-failure check; called from attempt/answer/sync code. |
| `src/middlewares/attemptOwnership.middleware.js` | Create | Load attempt, ensure studentId = req.user.id or admin/instructor. |
| `src/routes/attempt.routes.js` | **Extend** | Add GET in-progress, GET :attemptId, GET :attemptId/questions, GET :attemptId/time, GET/PUT :attemptId/checkpoint, POST :attemptId/events, GET :attemptId/audit, GET :attemptId/audit/verify, GET :attemptId/violations. |
| `src/routes/answer.routes.js` | **Extend** | POST :attemptId/sync, GET :attemptId/answers (or under attempt routes). |
| `src/routes/violation.routes.js` | Create | Or fold into attempt.routes and exam.routes: GET attempts/:attemptId/violations, GET exams/:examId/violations, PATCH violations/:id. |
| `src/utils/auditHash.js` | Create | Or inside audit.service — SHA256 chain computation. |
| `src/app.js` | Edit | Register attempt routes, answer routes, violation routes, and student exam list (exams/available, exams/:examId/my-attempts). **Comment: "Part 2 routes"** for clean merge. |

---

## 3. Routes you own (register in app.js)

| Method | Path | Purpose |
|--------|------|---------|
| POST | /api/v1/exams/:examId/start | Start attempt (or under /api/v1/attempts) |
| GET | /api/v1/attempts/in-progress | Get in-progress attempt (query: examId) |
| POST | /api/v1/attempts/:attemptId/submit | Submit attempt |
| GET | /api/v1/attempts/:attemptId | Get attempt status |
| GET | /api/v1/attempts/:attemptId/questions | Get questions for attempt (deterministic order) |
| GET | /api/v1/attempts/:attemptId/time | Remaining time, server time, expiresAt |
| GET | /api/v1/time | Optional server time only |
| GET, PUT | /api/v1/attempts/:attemptId/checkpoint | Get/save checkpoint |
| POST | /api/v1/attempts/:attemptId/events | Report disconnect/reconnect |
| POST | /api/answers or /api/v1/attempts/:attemptId/answers | Save single answer |
| POST | /api/v1/attempts/:attemptId/sync | Batch sync answers |
| GET | /api/v1/attempts/:attemptId/answers | Get synced answers |
| GET | /api/v1/attempts/:attemptId/audit | List audit log |
| GET | /api/v1/attempts/:attemptId/audit/verify | Verify audit chain |
| GET | /api/v1/attempts/:attemptId/violations | List violations for attempt |
| GET | /api/v1/exams/:examId/violations | List violations for exam (admin) |
| PATCH | /api/v1/violations/:id | Review violation |
| GET | /api/v1/exams/available | List exams available to me |
| GET | /api/v1/exams/:examId/my-attempts | My attempts for exam |

Use `verifyJWT` and `attemptOwnership` (or equivalent) on all attempt-scoped routes. Use Part 1’s `requireRole` on PATCH violations/:id if available.

---

## 4. Dependencies on Part 1

- **is_exam_active:** You need this for start_attempt. Until Part 1 merges, you can stub: raw SQL `SELECT true AS active` so your flow runs.
- **Exam + ExamQuestion:** You read via Prisma in "get questions for attempt"; no HTTP call to Part 1.
- **AccommodationRequest:** In start_attempt, look up approved AccommodationRequest for student+exam and set timeExtensionsMinutes on ExamAttempt.

---

## 5. Avoiding merge conflicts

- **app.js:** Add your route block under a comment `// ---- Part 2 routes ----`. Part 1 adds their block above with `// ---- Part 1 routes ----`.
- **Prisma schema:** Do not change it. Coordinate if either side needs a new field.
- **attempt.controller.js / answer.controller.js:** You extend these; Part 1 does not touch them. Only you add audit and SyncQueue logic here.
- **Get attempt result (48):** Agree with Part 1 who implements GET /api/v1/attempts/:attemptId/result. If Part 1 owns it, you only ensure attempt and answers are in DB; if you own it, add the route and return score/feedback.

---

## 6. Integration order

1. Part 1 merges **is_exam_active** first (or you stub it).
2. You implement attempt lifecycle, questions, timing, checkpoint, answers, sync, audit, integrity, Redis, student list in parallel with Part 1.
3. When merging, integrate app.js (both blocks). Test: start exam (your code) with exam from Part 1; submit; see report (Part 1).
4. You implement "apply accommodation on attempt start" (feature 17) by reading AccommodationRequest in start_attempt; no change in Part 1’s accommodation APIs.
