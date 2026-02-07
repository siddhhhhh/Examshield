# Part 2 Routes – Postman Testing Guide

**Base URL:** `http://localhost:3000`  
**Auth:** After login/register, set header: `Authorization: Bearer <accessToken>`

Replace placeholders in URLs:
- `<examId>` – UUID of an exam (from Part 1 or Prisma Studio)
- `<attemptId>` – UUID returned when you start an attempt
- `<questionId>` – UUID of a question (from exam questions response)
- `<violationId>` – UUID of an integrity violation

---

## 1. Health (no auth)

| Method | URL | Body |
|--------|-----|------|
| GET | `http://localhost:3000/health` | — |

---

## 2. Auth (get token first)

### Register student
- **POST** `http://localhost:3000/api/v1/auth/register`
- **Headers:** `Content-Type: application/json`
- **Body (raw JSON):**
```json
{
  "firstName": "Jane",
  "lastName": "Doe",
  "email": "jane@example.com",
  "password": "SecurePass123",
  "role": "student",
  "studentId": "STU001"
}
```

### Login (copy `data.accessToken`)
- **POST** `http://localhost:3000/api/v1/auth/login`
- **Headers:** `Content-Type: application/json`
- **Body:**
```json
{
  "email": "jane@example.com",
  "password": "SecurePass123"
}
```

Use the returned `accessToken` in **Authorization: Bearer \<token>** for all Part 2 routes below.

---

## 3. Exams (student list) – `/api/v1/exams`

### Get available exams
- **GET** `http://localhost:3000/api/v1/exams/available`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Body:** none

### My attempts for an exam
- **GET** `http://localhost:3000/api/v1/exams/<examId>/my-attempts`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Body:** none

### List violations for an exam (admin/instructor)
- **GET** `http://localhost:3000/api/v1/exams/<examId>/violations`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Body:** none

---

## 4. Attempts – `/api/v1/attempts`

### Get in-progress attempt (resume)
- **GET** `http://localhost:3000/api/v1/attempts/in-progress?examId=<examId>`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Body:** none

### Server time only
- **GET** `http://localhost:3000/api/v1/attempts/time`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Body:** none

### Start attempt
- **POST** `http://localhost:3000/api/v1/attempts/<examId>/start`
- **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
- **Body:** none (empty `{}` or no body)

### Get attempt status
- **GET** `http://localhost:3000/api/v1/attempts/<attemptId>`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Body:** none

### Submit attempt
- **POST** `http://localhost:3000/api/v1/attempts/<attemptId>/submit`
- **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
- **Body:** none (empty `{}` or no body)

### Get questions for attempt
- **GET** `http://localhost:3000/api/v1/attempts/<attemptId>/questions`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Body:** none

### Get remaining time
- **GET** `http://localhost:3000/api/v1/attempts/<attemptId>/time`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Body:** none

### Get checkpoint
- **GET** `http://localhost:3000/api/v1/attempts/<attemptId>/checkpoint`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Body:** none

### Save checkpoint
- **PUT** `http://localhost:3000/api/v1/attempts/<attemptId>/checkpoint`
- **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
- **Body:**
```json
{
  "checkpointData": {
    "currentQuestionIndex": 2,
    "draftAnswers": {
      "question-uuid-1": "A",
      "question-uuid-2": "Some text"
    }
  }
}
```

### Report connection event (disconnect)
- **POST** `http://localhost:3000/api/v1/attempts/<attemptId>/events`
- **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
- **Body:**
```json
{
  "eventType": "disconnect",
  "clientTimestamp": "2025-02-07T10:30:00.000Z"
}
```

### Report connection event (reconnect)
- **POST** `http://localhost:3000/api/v1/attempts/<attemptId>/events`
- **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
- **Body:**
```json
{
  "eventType": "reconnect"
}
```

### List audit log
- **GET** `http://localhost:3000/api/v1/attempts/<attemptId>/audit`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Body:** none

### Verify audit chain
- **GET** `http://localhost:3000/api/v1/attempts/<attemptId>/audit/verify`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Body:** none

### List violations for attempt
- **GET** `http://localhost:3000/api/v1/attempts/<attemptId>/violations`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Body:** none

### Get synced answers
- **GET** `http://localhost:3000/api/v1/attempts/<attemptId>/answers`
- **Headers:** `Authorization: Bearer <accessToken>`
- **Body:** none

### Batch sync answers
- **POST** `http://localhost:3000/api/v1/attempts/<attemptId>/sync`
- **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
- **Body:**
```json
{
  "answers": [
    {
      "questionId": "question-uuid-1",
      "answerText": "A",
      "answerData": { "selected": "A" },
      "version": 1,
      "clientTimestamp": "2025-02-07T10:25:00.000Z"
    },
    {
      "questionId": "question-uuid-2",
      "answerText": "My essay answer",
      "version": 1,
      "clientTimestamp": "2025-02-07T10:26:00.000Z"
    }
  ]
}
```

### Save single answer (under attempt)
- **POST** `http://localhost:3000/api/v1/attempts/<attemptId>/answers`
- **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
- **Body:**
```json
{
  "questionId": "question-uuid-1",
  "answerText": "A",
  "answerData": { "selected": "A" },
  "version": 1,
  "clientTimestamp": "2025-02-07T10:25:00.000Z"
}
```
- Minimal body (version required):
```json
{
  "questionId": "question-uuid-1",
  "version": 1
}
```

---

## 5. Answers (legacy) – `/api/answers`

### Save single answer (attemptId in body)
- **POST** `http://localhost:3000/api/answers`
- **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
- **Body:**
```json
{
  "attemptId": "attempt-uuid",
  "questionId": "question-uuid-1",
  "answerText": "B",
  "answerData": { "selected": "B" },
  "version": 1,
  "clientTimestamp": "2025-02-07T10:27:00.000Z"
}
```

---

## 6. Violations – `/api/v1/violations`

### Review violation (admin/instructor)
- **PATCH** `http://localhost:3000/api/v1/violations/<violationId>`
- **Headers:** `Authorization: Bearer <accessToken>`, `Content-Type: application/json`
- **Body:**
```json
{
  "reviewed": true,
  "actionTaken": "No action - within policy",
  "notes": "Resume count acceptable for unstable network."
}
```
- Partial:
```json
{
  "reviewed": true
}
```

---

## Suggested test order

1. **Health** – GET `/health`
2. **Register** – POST `/api/v1/auth/register` (body above)
3. **Login** – POST `/api/v1/auth/login` (body above), copy `accessToken`
4. **Available exams** – GET `/api/v1/exams/available` (need at least one published exam in DB)
5. **Start attempt** – POST `/api/v1/attempts/<examId>/start`, copy `data.id` as `<attemptId>`
6. **Get questions** – GET `/api/v1/attempts/<attemptId>/questions`, copy a `question.id` as `<questionId>`
7. **Get time** – GET `/api/v1/attempts/<attemptId>/time`
8. **Save answer** – POST `/api/v1/attempts/<attemptId>/answers` (body with that questionId, version 1)
9. **Save checkpoint** – PUT `/api/v1/attempts/<attemptId>/checkpoint` (body above)
10. **Get answers** – GET `/api/v1/attempts/<attemptId>/answers`
11. **Audit log** – GET `/api/v1/attempts/<attemptId>/audit`
12. **Verify chain** – GET `/api/v1/attempts/<attemptId>/audit/verify`
13. **Submit** – POST `/api/v1/attempts/<attemptId>/submit`
14. **My attempts** – GET `/api/v1/exams/<examId>/my-attempts`

If you have no exams yet, create an Exam and ExamQuestion (and optionally QuestionBank + Questions) via **Part 1** or **Prisma Studio** (`npx prisma studio`).
