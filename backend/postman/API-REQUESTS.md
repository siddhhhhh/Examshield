# Hackfusion API – Postman requests

**Base URL:** `http://localhost:3000` (or set `PORT` in `.env`)

---

## 1. Health

| Method | URL | Headers | Body |
|--------|-----|---------|------|
| GET | `http://localhost:3000/health` | — | — |

---

## 2. Auth (`/api/v1/auth`)

### Register
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/auth/register`  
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
- **Roles:** `student` \| `instructor` \| `admin`. Use `studentId` only when `role` is `student`.

### Login
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/auth/login`  
- **Headers:** `Content-Type: application/json`  
- **Body (raw JSON):**
```json
{
  "email": "jane@example.com",
  "password": "SecurePass123"
}
```
- **Response:** Copy `data.accessToken` (and optionally `data.refreshToken`) for protected routes.

### Get current user (me)
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/auth/me`  
- **Headers:** `Authorization: Bearer YOUR_ACCESS_TOKEN`

### Logout
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/auth/logout`  
- **Headers:** `Authorization: Bearer YOUR_ACCESS_TOKEN`

### Refresh token
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/auth/refresh-token`  
- **Headers:** `Content-Type: application/json`  
- **Body (raw JSON):**
```json
{
  "refreshToken": "PASTE_REFRESH_TOKEN_FROM_LOGIN_OR_REGISTER_RESPONSE"
}
```

---

## 3. Users (`/api/v1/users`)

### Get all users
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/users`

### Get user by ID
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/users/USER_UUID`

### Create user
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/users`  
- **Headers:** `Content-Type: application/json`  
- **Body (raw JSON):**
```json
{
  "email": "newuser@example.com",
  "password": "Password123",
  "firstName": "New",
  "lastName": "User",
  "role": "student"
}
```
- Optional: `"name": "Full Name"` (used if firstName/lastName omitted).

### Update user
- **Method:** PUT  
- **URL:** `http://localhost:3000/api/v1/users/USER_UUID`  
- **Headers:** `Content-Type: application/json`  
- **Body (raw JSON):**
```json
{
  "firstName": "Updated",
  "lastName": "Name",
  "email": "updated@example.com"
}
```
- Optional: `"name": "Full Name"`.

### Delete user
- **Method:** DELETE  
- **URL:** `http://localhost:3000/api/v1/users/USER_UUID`

---

## 4. Attempts (`/api/v1/attempts`) – require auth

**Headers for both:** `Authorization: Bearer YOUR_ACCESS_TOKEN`

### Start attempt
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/attempts/EXAM_UUID/start`  
- Replace `EXAM_UUID` with a real exam ID from your database.

### Submit attempt
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/attempts/ATTEMPT_UUID/submit`  
- Replace `ATTEMPT_UUID` with the attempt ID returned from **Start attempt**.

---

## 5. Answers (`/api/v1/answers`) – require auth

### Save answer
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/answers`  
- **Headers:**  
  - `Content-Type: application/json`  
  - `Authorization: Bearer YOUR_ACCESS_TOKEN`  
- **Body (raw JSON):**
```json
{
  "attemptId": "ATTEMPT_UUID",
  "questionId": "QUESTION_UUID",
  "answerText": "My answer",
  "answerData": null,
  "version": 1
}
```
- Replace `ATTEMPT_UUID` and `QUESTION_UUID` with real IDs. Increment `version` for each update of the same question.

---

## 6. Part 1 – Question banks (`/api/v1/question-banks`) – admin/instructor

**Headers:** `Authorization: Bearer YOUR_ACCESS_TOKEN` (instructor or admin)

### List question banks
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/question-banks`

### Create question bank
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/question-banks`  
- **Body (raw JSON):**
```json
{
  "name": "Math 101",
  "description": "Algebra and calculus"
}
```

### Get question bank
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/question-banks/QUESTION_BANK_UUID`

### Update question bank
- **Method:** PATCH  
- **URL:** `http://localhost:3000/api/v1/question-banks/QUESTION_BANK_UUID`  
- **Body (raw JSON):**
```json
{
  "name": "Math 101 Updated",
  "description": "Updated description",
  "isPublished": true
}
```

### Delete question bank
- **Method:** DELETE  
- **URL:** `http://localhost:3000/api/v1/question-banks/QUESTION_BANK_UUID`

### List questions in bank
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/question-banks/QUESTION_BANK_UUID/questions?page=1&limit=20&type=multiple_choice&difficulty=1`

---

## 7. Part 1 – Questions (`/api/v1/questions`) – admin/instructor

### List questions
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/questions?questionBankId=QUESTION_BANK_UUID&page=1&limit=20`

### Create question
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/questions`  
- **Body (raw JSON):**
```json
{
  "questionBankId": "QUESTION_BANK_UUID",
  "questionText": "What is 2 + 2?",
  "questionType": "multiple_choice",
  "difficultyLevel": 1,
  "points": 2,
  "options": ["3", "4", "5", "6"],
  "correctAnswer": "4"
}
```
- **questionType:** `multiple_choice` | `true_false` | `short_answer` | `essay` | `code`

### Get question
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/questions/QUESTION_UUID`

### Update question
- **Method:** PATCH  
- **URL:** `http://localhost:3000/api/v1/questions/QUESTION_UUID`  
- **Body (raw JSON):**
```json
{
  "questionText": "What is 2 + 2? (updated)",
  "points": 3
}
```

### Delete question
- **Method:** DELETE  
- **URL:** `http://localhost:3000/api/v1/questions/QUESTION_UUID`

---

## 8. Part 1 – Exams (`/api/v1/exams`) – admin/instructor

### List exams
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/exams`
- **Role-aware:** **Students** get published exams (available + upcoming + ended), with `questionCount`, `listType` (`available` \| `upcoming` \| `ended`), `inProgressAttemptId` / `completedAttempts`. **Instructors/Admins** get exams they created (or all for admin). Requires auth.

**Postman request (copy this):**

| Field | Value |
|--------|--------|
| **Method** | `GET` |
| **URL** | `http://localhost:3000/api/v1/exams` |
| **Headers** | `Content-Type: application/json` |
| | `Authorization: Bearer {{accessToken}}` |

1. **Get a token:** Create a **POST** request to `http://localhost:3000/api/v1/auth/login` with body:
   ```json
   { "email": "your@email.com", "password": "YourPassword" }
   ```
   From the response, copy `data.accessToken`.
2. **List exams:** Create a **GET** request to `http://localhost:3000/api/v1/exams`. In **Headers**, add:
   - Key: `Authorization` → Value: `Bearer <paste accessToken here>`
   - Key: `Content-Type` → Value: `application/json`
3. Send the request. You should get `200` with `data` as an array (empty `[]` if no exams, or list of exams for your role).

---

**Test: List exams as student (Postman)**

1. **Login as student**  
   - **Method:** `POST`  
   - **URL:** `http://localhost:3000/api/v1/auth/login`  
   - **Headers:** `Content-Type: application/json`  
   - **Body (raw JSON):**
   ```json
   {
     "email": "student@example.com",
     "password": "YourStudentPassword"
   }
   ```
   - Copy `data.accessToken` from the response.

2. **List exams (student)**  
   - **Method:** `GET`  
   - **URL:** `http://localhost:3000/api/v1/exams`  
   - **Headers:**
     - `Content-Type`: `application/json`
     - `Authorization`: `Bearer <paste student accessToken here>`
   - Send. Response: `200` with `data` array of published exams. Each item has `listType`: `"available"` (open now), `"upcoming"` (future), or `"ended"` (past).

**Example response (student, with exams):**
```json
{
  "message": "Success",
  "data": [
    {
      "id": "...",
      "title": "Midterm",
      "durationMinutes": 60,
      "startTime": "...",
      "endTime": "...",
      "questionCount": 10,
      "listType": "available",
      "inProgressAttemptId": null
    },
    {
      "id": "...",
      "title": "Final",
      "listType": "upcoming",
      "questionCount": 20,
      "completedAttempts": 0
    },
    {
      "id": "...",
      "title": "Quiz 1",
      "listType": "ended",
      "questionCount": 5,
      "completedAttempts": 1
    }
  ],
  "statusCode": 200,
  "success": true
}
```

**Why `data` is empty:** Students only see **published** exams. You must create an exam as an **instructor** and set `isPublished: true`. Use the steps below.

---

**Seed data: create one exam so students get non-empty `data`**

Do these in order (all with base URL `http://localhost:3000`).

**Step 1 – Register an instructor** (if you don’t have one)

- **Method:** `POST`
- **URL:** `http://localhost:3000/api/v1/auth/register`
- **Headers:** `Content-Type: application/json`
- **Body (raw JSON):**
```json
{
  "firstName": "Instructor",
  "lastName": "One",
  "email": "instructor@example.com",
  "password": "InstructorPass123",
  "role": "instructor"
}
```

**Step 2 – Login as instructor**

- **Method:** `POST`
- **URL:** `http://localhost:3000/api/v1/auth/login`
- **Headers:** `Content-Type: application/json`
- **Body (raw JSON):**
```json
{
  "email": "instructor@example.com",
  "password": "InstructorPass123"
}
```
- Copy `data.accessToken` from the response → use as **instructor token** below.

**Step 3 – Create an exam** (window that includes “now” so it shows as **available**)

- **Method:** `POST`
- **URL:** `http://localhost:3000/api/v1/exams`
- **Headers:** `Content-Type: application/json`, `Authorization: Bearer <instructor token>`
- **Body (raw JSON):** Use dates so that **startTime ≤ now ≤ endTime** (e.g. started 1 hour ago, ends in 24 hours):

```json
{
  "title": "Sample Midterm",
  "description": "Chapters 1–5",
  "durationMinutes": 60,
  "startTime": "2026-02-07T00:00:00.000Z",
  "endTime": "2026-02-10T23:59:59.000Z",
  "gracePeriodMinutes": 5,
  "randomizeQuestions": true,
  "randomizeOptions": true,
  "passingScore": 60,
  "maxAttempts": 2
}
```

- **Tip:** For “available” now, set `startTime` to yesterday and `endTime` to tomorrow (ISO 8601). Example for “right now” in your timezone:  
  - `startTime`: e.g. `2026-02-07T00:00:00.000Z`  
  - `endTime`: e.g. `2026-02-10T23:59:59.000Z`  
  Replace with dates that bracket the current time.
- From the response, copy the exam **id** (e.g. `data.id`) → **EXAM_UUID**.

**Step 4 – Publish the exam** (required for students to see it)

- **Method:** `PATCH`
- **URL:** `http://localhost:3000/api/v1/exams/EXAM_UUID`
- **Headers:** `Content-Type: application/json`, `Authorization: Bearer <instructor token>`
- **Body (raw JSON):**
```json
{
  "isPublished": true
}
```
- Replace `EXAM_UUID` with the id from Step 3.

**Step 5 – List exams as student**

- **Method:** `GET`
- **URL:** `http://localhost:3000/api/v1/exams`
- **Headers:** `Content-Type: application/json`, `Authorization: Bearer <student accessToken>`
- Login as a **student** first (register or login), then use that token here.

You should get `200` with `data` containing at least one exam (e.g. `listType: "available"` if now is between that exam’s start and end).

**Optional – Add questions to the exam**

- You need at least one **question bank** and **question** (create as instructor). Then:
- **Method:** `POST`
- **URL:** `http://localhost:3000/api/v1/exams/EXAM_UUID/questions`
- **Headers:** `Content-Type: application/json`, `Authorization: Bearer <instructor token>`
- **Body (raw JSON):**
```json
[
  { "questionId": "QUESTION_UUID", "orderIndex": 0 }
]
```
- Students can still see the exam with 0 questions; attaching questions is needed to **take** the exam.

---

### Create exam
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/exams`  
- **Body (raw JSON):**
```json
{
  "title": "Midterm Exam",
  "description": "Chapters 1–5",
  "durationMinutes": 60,
  "startTime": "2026-03-01T09:00:00.000Z",
  "endTime": "2026-03-01T17:00:00.000Z",
  "gracePeriodMinutes": 5,
  "randomizeQuestions": true,
  "randomizeOptions": true,
  "passingScore": 60,
  "maxAttempts": 2
}
```

### Get exam
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/exams/EXAM_UUID`

### Update exam / Publish
- **Method:** PATCH  
- **URL:** `http://localhost:3000/api/v1/exams/EXAM_UUID`  
- **Body (raw JSON):**
```json
{
  "title": "Midterm Exam (Updated)",
  "isPublished": true
}
```
- Publish only after attaching questions.

### Delete exam
- **Method:** DELETE  
- **URL:** `http://localhost:3000/api/v1/exams/EXAM_UUID`

### List exam questions
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/exams/EXAM_UUID/questions`

### Attach questions to exam
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/exams/EXAM_UUID/questions`  
- **Body (raw JSON):**
```json
[
  { "questionId": "QUESTION_UUID_1", "orderIndex": 0, "pointsOverride": 2 },
  { "questionId": "QUESTION_UUID_2", "orderIndex": 1 }
]
```

---

## 9. Part 1 – Accommodations

**All need:** `Authorization: Bearer YOUR_ACCESS_TOKEN`

### Request accommodation (student)
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/exams/EXAM_UUID/accommodations`  
- **Body (raw JSON):**
```json
{
  "accommodationType": "extra_time",
  "timeExtensionMinutes": 30,
  "specialRequirements": {}
}
```

### List my accommodation requests (student)
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/accommodations`

### List accommodations for exam (admin/instructor)
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/exams/EXAM_UUID/accommodations`

### Approve / Deny accommodation (admin/instructor)
- **Method:** PATCH  
- **URL:** `http://localhost:3000/api/v1/accommodations/ACCOMMODATION_REQUEST_UUID`  
- **Body (raw JSON):**
```json
{
  "status": "approved",
  "notes": "Approved for 30 min extra"
}
```
- **status:** `approved` | `denied`

---

## 10. Part 1 – Grading & results

### Get attempt result
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/attempts/ATTEMPT_UUID/result`  
- **Headers:** `Authorization: Bearer YOUR_ACCESS_TOKEN`  
- Owner (student) or instructor/admin.

### Trigger auto-grade (admin/instructor)
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/attempts/ATTEMPT_UUID/grade`  
- **Headers:** `Authorization: Bearer YOUR_ACCESS_TOKEN`

### Manual grade answer (admin/instructor)
- **Method:** PATCH  
- **URL:** `http://localhost:3000/api/v1/answers/ANSWER_UUID`  
- **Headers:** `Authorization: Bearer YOUR_ACCESS_TOKEN`  
- **Body (raw JSON):**
```json
{
  "pointsAwarded": 5,
  "feedback": "Good explanation.",
  "isCorrect": true
}
```

---

## 11. Part 1 – Reporting (admin/instructor)

### Exam statistics
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/exams/EXAM_UUID/statistics`

### Question statistics
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/exams/EXAM_UUID/question-statistics`

### Student score list
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/exams/EXAM_UUID/scores`

---

## 12. Automatic emails – `/api/v1/email-schedules` (instructor/admin)

Instructors can create **scheduled emails** sent to all students (or only students of a specific exam) using **node-cron**. Configure SMTP in `.env` (see below).

**Headers:** `Authorization: Bearer YOUR_ACCESS_TOKEN` (instructor or admin)

### List schedules
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/email-schedules`  
- Instructors see their own schedules; admins see all.

### Create schedule
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/email-schedules`  
- **Body (raw JSON):**
```json
{
  "cronExpression": "0 9 * * *",
  "subject": "Daily reminder",
  "body": "Hello! This is your daily reminder to check the exam portal.",
  "examId": null
}
```
- **cronExpression:** 5 fields = minute, hour, day-of-month, month, day-of-week. Example: `"0 9 * * *"` = 9:00 AM every day.  
- **examId:** optional; if set, only students who have an attempt for this exam receive the email; if null, **all students** receive it.

### Get one schedule
- **Method:** GET  
- **URL:** `http://localhost:3000/api/v1/email-schedules/SCHEDULE_UUID`

### Update schedule
- **Method:** PATCH  
- **URL:** `http://localhost:3000/api/v1/email-schedules/SCHEDULE_UUID`  
- **Body:** any of `cronExpression`, `subject`, `body`, `examId`, `isActive`.

### Delete schedule
- **Method:** DELETE  
- **URL:** `http://localhost:3000/api/v1/email-schedules/SCHEDULE_UUID`

### Run now (send immediately)
- **Method:** POST  
- **URL:** `http://localhost:3000/api/v1/email-schedules/SCHEDULE_UUID/run-now`  
- Sends the schedule’s email to all target students once, without waiting for the cron time.

**SMTP (optional):** Set in `.env` for emails to be sent; if not set, schedules run but no mail is sent:
- `SMTP_HOST`, `SMTP_PORT` (e.g. 587), `SMTP_USER`, `SMTP_PASS`
- `SMTP_SECURE=true` for port 465
- `MAIL_FROM` (optional, default: SMTP_USER)

---

## Suggested test order

1. **Health** – GET `/health`  
2. **Register** – POST `/api/v1/auth/register` → copy `accessToken`  
3. **Login** – POST `/api/v1/auth/login` → copy `accessToken` (if already registered)  
4. **Get me** – GET `/api/v1/auth/me` with `Authorization: Bearer <token>`  
5. **Get all users** – GET `/api/v1/users`  
6. **Create user** – POST `/api/v1/users`  
7. **Get user by ID** – GET `/api/v1/users/<id>`  
8. **Update user** – PUT `/api/v1/users/<id>`  
9. **Part 1:** Login as **instructor** → Create question bank → Create questions → Create exam → Attach questions → Publish exam.  
10. **Part 1:** Login as **student** → Request accommodation → (as instructor) Approve accommodation.  
11. **Start attempt** – POST `/api/v1/attempts/<examId>/start` (need a valid published exam)  
12. **Save answer** – POST `/api/v1/answers` with valid `attemptId` and `questionId`  
13. **Submit attempt** – POST `/api/v1/attempts/<attemptId>/submit`  
14. **Get attempt result** – GET `/api/v1/attempts/<attemptId>/result`  
15. (Optional) **Trigger auto-grade** – POST `/api/v1/attempts/<attemptId>/grade` (instructor)  
16. **Exam statistics / scores** – GET `/api/v1/exams/<examId>/statistics`, `/scores`  
17. **Logout** – POST `/api/v1/auth/logout`

---

## Postman collection

Import the file **`Hackfusion API.postman_collection.json`** in this folder.

- Set collection variable **`baseUrl`** = `http://localhost:3000` (or your port).  
- After **Login** or **Register**, the collection script saves **`accessToken`**; protected requests use it automatically.  
- Set **`examId`** and **`attemptId`** in collection variables when you have them (or edit the request URLs).
