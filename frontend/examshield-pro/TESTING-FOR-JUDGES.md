# Testing Guide for Judges – Offline Sync & Data Flow

This guide shows how to **demonstrate** the exam flow: **Frontend → IndexedDB → Server**, plus **offline answering** and **sync when back online**.

---

## Prerequisites

1. **Backend running:** `cd backend && npm run dev` (default `http://localhost:3000`)
2. **Frontend running:** `cd frontend/examshield-pro && npm run dev` (default `http://localhost:5173`)
3. **At least one published exam** with questions (create via instructor flow or API; see backend `PART2_ROUTES_POSTMAN.md` for seeding)

---

## 1. Open DevTools (so judges can see what’s happening)

- **Chrome/Edge:** `F12` or Right‑click → Inspect
- Go to **Application** tab → **Storage** → **IndexedDB** → `ExamShieldDB`
  - You’ll see object stores: `answers`, `connectionLogs`, `examState`
- Keep **Network** tab open (filter: `Fetch/XHR`) to see API calls

---

## 2. Login as student and start an exam

1. Go to `http://localhost:5173` (or your frontend URL)
2. Login as a **student** (register one if needed)
3. Open **Available exams** (or student dashboard) and click **Start** on an exam
4. Confirm fullscreen if prompted and start the attempt

**What to show:** In **Network** tab you should see:
- `GET /api/v1/attempts/in-progress?examId=...`
- `POST /api/v1/attempts/<examId>/start`
- `GET /api/v1/attempts/<attemptId>/questions`

---

## 3. Online: answer a question (IndexedDB + server)

1. Select an answer (MCQ or type in a text answer)
2. In **Application → IndexedDB → ExamShieldDB → answers**, click **Refresh**: you should see a new row (e.g. `attemptId_questionId`) with `status: "synced"`
3. In **Network** tab you should see: `POST /api/v1/attempts/<attemptId>/answers` (200/201)

**Say to judges:**  
“Every answer is written to IndexedDB first, then sent to the server. Redis on the server caches attempt data and stores a heartbeat for this attempt.”

---

## 4. Go offline and keep answering

1. In DevTools go to **Network** tab
2. Open the **throttling** dropdown (usually “No throttling”) and choose **Offline** (or in Chrome: **Application** → **Service Workers** → check “Offline” if available; otherwise use **Network conditions** and uncheck “Online”)
3. Answer **2–3 more questions** while offline

**What to show:**
- **UI:** Status should show something like “Offline” or “X answers pending sync”
- **IndexedDB:** Refresh the `answers` store – new rows should have `status: "pending"`
- **Network:** Failed (red) requests for `POST .../answers` or no outgoing requests

**Say to judges:**  
“While offline, answers are only stored in IndexedDB with status ‘pending’. No server calls succeed.”

---

## 5. Go back online and watch sync

1. Turn **off** “Offline” (back to “No throttling” or Online)
2. Wait a couple of seconds

**What to show:**
- **Network:** A single `POST /api/v1/attempts/<attemptId>/answers/batch` with body containing all pending answers (200)
- **UI:** “Syncing…” then “Connected – all answers synced”
- **IndexedDB:** Refresh `answers` – all rows for this attempt should now have `status: "synced"`

**Say to judges:**  
“When the app detects we’re back online, it reads all pending answers from IndexedDB and sends them in one batch to the server, then marks them as synced locally.”

---

## 6. Optional: connection events (disconnect/reconnect)

- Backend supports `POST .../attempts/<attemptId>/connection-event` with `eventType: "disconnect"` or `"reconnect"`.
- If the frontend calls this when going offline/online, you can show in **Network** tab (or in backend logs) that connection events are sent for proctoring/audit.

---

## 7. Optional: verify server state after sync

1. After syncing, **submit the exam** (or just continue)
2. In another tab or Postman:  
   `GET /api/v1/attempts/<attemptId>/answers` with `Authorization: Bearer <student_token>`
3. Response should include all answers (including those that were saved while offline and synced in step 5).

**Say to judges:**  
“The server now has the same answers as the client; the batch sync after reconnect persisted them.”

---

## Quick checklist for judges

| Step | What to show |
|------|----------------|
| 1 | DevTools open: Application (IndexedDB) + Network |
| 2 | Start exam → see start + questions API calls |
| 3 | Answer online → row in IndexedDB + `POST .../answers` |
| 4 | Switch to Offline → answer 2–3 questions → new rows with `pending` |
| 5 | Switch back Online → one `POST .../answers/batch` → all rows `synced` |
| 6 | Submit or fetch `/answers` → server has all answers |

---

## Backend (for judges who ask)

- **Redis:** Used for attempt cache, remaining-time cache, heartbeat, and SyncQueue locking (no mocks).
- **SyncQueue:** A periodic job (e.g. every 60s) processes any pending SyncQueue rows; normal answer save path writes to DB and marks the queue item completed immediately.
- **Flow:** Browser → IndexedDB (always) → when online, single-answer `POST .../answers` or on reconnect batch `POST .../answers/batch` → server stores in DB and updates Redis heartbeat/cache.
