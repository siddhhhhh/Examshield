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

## 4. Attempts (`/api/attempts`) – require auth

**Headers for both:** `Authorization: Bearer YOUR_ACCESS_TOKEN`

### Start attempt
- **Method:** POST  
- **URL:** `http://localhost:3000/api/attempts/EXAM_UUID/start`  
- Replace `EXAM_UUID` with a real exam ID from your database.

### Submit attempt
- **Method:** POST  
- **URL:** `http://localhost:3000/api/attempts/ATTEMPT_UUID/submit`  
- Replace `ATTEMPT_UUID` with the attempt ID returned from **Start attempt**.

---

## 5. Answers (`/api/answers`) – require auth

### Save answer
- **Method:** POST  
- **URL:** `http://localhost:3000/api/answers`  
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

## Suggested test order

1. **Health** – GET `/health`  
2. **Register** – POST `/api/v1/auth/register` → copy `accessToken`  
3. **Login** – POST `/api/v1/auth/login` → copy `accessToken` (if already registered)  
4. **Get me** – GET `/api/v1/auth/me` with `Authorization: Bearer <token>`  
5. **Get all users** – GET `/api/v1/users`  
6. **Create user** – POST `/api/v1/users`  
7. **Get user by ID** – GET `/api/v1/users/<id>`  
8. **Update user** – PUT `/api/v1/users/<id>`  
9. **Start attempt** – POST `/api/attempts/<examId>/start` (need a valid exam ID from DB)  
10. **Save answer** – POST `/api/answers` with valid `attemptId` and `questionId`  
11. **Submit attempt** – POST `/api/attempts/<attemptId>/submit`  
12. **Logout** – POST `/api/v1/auth/logout`

---

## Postman collection

Import the file **`Hackfusion API.postman_collection.json`** in this folder.

- Set collection variable **`baseUrl`** = `http://localhost:3000` (or your port).  
- After **Login** or **Register**, the collection script saves **`accessToken`**; protected requests use it automatically.  
- Set **`examId`** and **`attemptId`** in collection variables when you have them (or edit the request URLs).
