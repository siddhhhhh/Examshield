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
