# Hackfusion — ExamShield (Online Exam Proctoring)

A full-stack, fault-tolerant online examination platform with an offline-first student experience, tamper-evident audit trails, proctoring features, and an extendable REST API.

This repository contains two main parts:

- `backend` — Node.js + Express API, PostgreSQL (Prisma), optional Redis caching, email scheduling, and integrity services.
- `frontend/examshield-pro` — A premium React + TypeScript single-page application (Vite) with offline-first IndexedDB sync, instructor dashboards, and student exam experience.

---

## Key Features

- Offline-first exam-taking (IndexedDB as single source of truth)
- Per-keystroke persistence and automatic reconnect sync
- Tamper-evident audit logs and integrity/violation tracking
- Role-based UI: Student, Instructor, Admin
- AI-assisted question generation (backend Gemini integration)
- Email scheduling and cron-based notifications
- Prisma ORM and comprehensive database schema for exam workflows

---

## Quick Start

Prerequisites

- Node.js (v18+ recommended)
- npm or yarn
- PostgreSQL database
- (Optional) Redis for caching

1) Clone the repo

```bash
git clone <repo-url>
cd Hackfusion
```

2) Backend: install, configure, run

```bash
cd backend
npm install
cp .env.example .env    # fill values in .env (DATABASE_URL, JWT_SECRET, etc.)

# Generate Prisma client
npm run prisma:generate

# Run migrations (development)
npm run prisma:migrate

# Start in development (auto-reload)
npm run dev
```

Required backend environment variables (minimum)

- `DATABASE_URL` — Postgres connection string
- `JWT_SECRET` — JSON Web Token secret
- Optional but recommended: `REFRESH_TOKEN_SECRET`
- In production: `REDIS_URL` or `REDIS_HOST` is required for Redis

Backend scripts (in `backend/package.json`)

- `dev` — start server with `node --watch`
- `start` — production start
- `prisma:generate`, `prisma:migrate`, `prisma:push`, `prisma:studio`

3) Frontend (examshield-pro): install & run

```bash
cd frontend/examshield-pro
npm install
npm run dev
```

Frontend scripts (in `frontend/examshield-pro/package.json`)

- `dev` — run Vite dev server
- `build` — build production assets
- `preview` — preview production build
- `test` / `test:watch` — run Vitest

Open the frontend (usually at `http://localhost:5173`) and point API requests to the backend port (default from `backend/src/constants.js`). See the backend `.env.example` and `backend/README.md` for recommended env values.

---

## Project Layout (high level)

- `backend/` — Express API, controllers, routes, Prisma schema (see `backend/prisma/schema.prisma`), services (email, grading, integrity), middlewares.
- `frontend/examshield-pro/` — React + TypeScript app; offline sync (`indexedDb.ts` + `useOfflineSync`), instructor & student pages, Redux store + persistence.
- `postman/` — API collection and example requests.

For deeper details, see `backend/README.md` and `frontend/examshield-pro/README.md` which contain component-level and developer notes.

---

## Database & Prisma

The backend uses Prisma with a PostgreSQL datasource. The schema models comprehensive exam workflows (Users, Exams, ExamAttempt, StudentAnswer, AuditLog, SyncQueue, IntegrityViolation, etc.) and supports role-based relations and analytics tables.

Common Prisma commands

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:studio
```

---

## Development Notes & Tips

- The backend is ESM (`type: module`) — use `import`/`export`.
- Health check endpoint: `GET /health` (reports Redis status).
- In production the backend enforces presence of Redis (see `backend/src/index.js`).
- Frontend is offline-first — IndexedDB stores answers and connection logs; the `useOfflineSync` hook handles reconnection syncing.

---
