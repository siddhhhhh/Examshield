# ExamShield — Fault-Tolerant Online Examination Platform

<p align="center">
  <strong>A premium, offline-first examination system built for academic integrity and resilience.</strong>
</p>

---

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Architecture](#architecture)
- [Role-Based Access](#role-based-access)
- [Application Flow](#application-flow)
- [Offline-First Architecture](#offline-first-architecture)
- [State Management](#state-management)
- [Data Model](#data-model)
- [Pages & Routes](#pages--routes)
- [Key Components](#key-components)
- [Getting Started](#getting-started)

---

## Overview

ExamShield is a **commercial-grade online examination platform** designed to ensure absolute data integrity and fault tolerance. It implements a "WhatsApp-style" offline-first persistence model where **IndexedDB is the single source of truth** for student answers — ensuring zero data loss even during network disruptions, browser crashes, or page refreshes.

### Key Highlights

- 🔒 **Tamper-proof audit trail** — SHA-256 hash chains + blockchain-anchored submission receipts
- 📡 **Offline-first by default** — Students never lose answers, even without internet
- 👥 **Three-role architecture** — Student, Instructor, Admin with dedicated dashboards
- 🎨 **Premium UI** — Cinematic animations via Framer Motion, GSAP ScrollTrigger, and Lenis smooth scrolling
- 📊 **Real-time monitoring** — Instructors can track student connectivity and integrity events live
- 🖥️ **Fullscreen Lockdown** — Enforced fullscreen mode with automatic termination on violations
- 📹 **Audio/Video Proctoring** — Camera and microphone monitoring throughout exams
- 🔐 **ID Verification** — Face recognition and ID document verification before exams

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | React 18 + TypeScript |
| **Build Tool** | Vite |
| **Styling** | Tailwind CSS + shadcn/ui |
| **State Management** | Redux Toolkit + Redux Persist |
| **Offline Storage** | IndexedDB via `idb` |
| **Animations** | Framer Motion + GSAP + Lenis |
| **Routing** | React Router v6 |
| **Data Fetching** | TanStack Query (React Query) |
| **Charts** | Recharts |
| **Form Handling** | React Hook Form + Zod |

---

## Project Structure

```
examshield/
├── public/
│   ├── favicon.ico
│   ├── placeholder.svg
│   └── robots.txt
│
├── src/
│   ├── components/
│   │   ├── instructor/
│   │   │   ├── ExamEditDialog.tsx        # Modal for editing exam details
│   │   │   └── QuestionDialog.tsx        # Modal for creating/editing questions
│   │   │
│   │   ├── landing/
│   │   │   ├── CTASection.tsx            # Call-to-action + Footer
│   │   │   ├── FeaturesSection.tsx       # Feature cards with scroll animations
│   │   │   ├── HeroSection.tsx           # Animated hero with parallax
│   │   │   ├── LandingNav.tsx            # Landing page navigation bar
│   │   │   ├── ParallaxLayer.tsx         # GSAP parallax utility
│   │   │   ├── StatsSection.tsx          # Animated counters section
│   │   │   ├── TestimonialsSection.tsx   # User testimonials carousel
│   │   │   └── WordReveal.tsx            # Text reveal animation
│   │   │
│   │   ├── layout/
│   │   │   ├── DashboardLayout.tsx       # Shared sidebar + topbar layout
│   │   │   ├── ProtectedRoute.tsx        # Auth guard with role-based redirect
│   │   │   ├── StatusBar.tsx             # Global status bar component
│   │   │   └── ThemeToggle.tsx           # Dark/light mode toggle
│   │   │
│   │   ├── shared/
│   │   │   ├── AnimatedCounter.tsx       # Number animation component
│   │   │   ├── AnimatedPage.tsx          # Page transition wrapper
│   │   │   └── DeleteConfirmDialog.tsx   # Reusable delete confirmation modal
│   │   │
│   │   ├── ui/                           # shadcn/ui component library
│   │   │   ├── button.tsx
│   │   │   ├── card.tsx
│   │   │   ├── dialog.tsx
│   │   │   ├── input.tsx
│   │   │   ├── select.tsx
│   │   │   ├── table.tsx
│   │   │   ├── tabs.tsx
│   │   │   ├── textarea.tsx
│   │   │   └── ... (40+ components)
│   │   │
│   │   └── NavLink.tsx                   # Custom NavLink with active styles
│   │
│   ├── data/
│   │   └── mockData.ts                   # All seed data (users, exams, questions, attempts, audit events)
│   │
│   ├── hooks/
│   │   ├── use-mobile.tsx                # Mobile viewport detection
│   │   ├── use-toast.ts                  # Toast notification hook
│   │   ├── useAppDispatch.ts             # Typed Redux dispatch + selector hooks
│   │   ├── useOfflineDemo.ts             # Standalone offline demo hook (Admin)
│   │   ├── useOfflineSync.ts             # ★ Core offline-first sync hook (Student Exam)
│   │   ├── useOnlineStatus.ts            # Network status detection
│   │   ├── useScrollAnimation.ts         # Intersection observer animations
│   │   ├── useSmoothScroll.ts            # Lenis + GSAP ScrollTrigger bridge
│   │   └── useTheme.ts                   # Theme persistence hook
│   │
│   ├── lib/
│   │   ├── animations.ts                 # Shared Framer Motion variants
│   │   ├── indexedDb.ts                  # ★ IndexedDB wrapper (answers + connectionLogs stores)
│   │   └── utils.ts                      # Tailwind merge + utility functions
│   │
│   ├── pages/
│   │   ├── admin/
│   │   │   └── Dashboard.tsx             # System health, user management, blockchain panel
│   │   │
│   │   ├── exam/
│   │   │   ├── TakeExam.tsx              # ★ Student exam page (offline-first)
│   │   │   └── ExamComplete.tsx          # Post-submission results + blockchain receipt
│   │   │
│   │   ├── instructor/
│   │   │   ├── AIQuestionGenerator.tsx   # AI-powered question generation
│   │   │   ├── AuditLogs.tsx             # Hash-chain verified audit trail
│   │   │   ├── CourseMaterials.tsx       # File upload + material management
│   │   │   ├── Dashboard.tsx             # Instructor overview with charts
│   │   │   ├── ExamBuilder.tsx           # Create new exams with questions
│   │   │   ├── Exams.tsx                 # Exam list with CRUD operations
│   │   │   ├── Monitor.tsx               # Live exam monitoring + integrity alerts
│   │   │   ├── OfflineDemo.tsx           # Offline demo (Admin-accessible)
│   │   │   ├── QuestionBank.tsx          # Global question repository
│   │   │   └── StudentResponses.tsx      # View submitted exam attempts
│   │   │
│   │   ├── student/
│   │   │   ├── Dashboard.tsx             # Student overview with upcoming exams
│   │   │   ├── Exams.tsx                 # Available exams list
│   │   │   └── Results.tsx               # Past results with blockchain verification
│   │   │
│   │   ├── Index.tsx                     # Landing page (public)
│   │   ├── Login.tsx                     # Role-based login
│   │   ├── NotFound.tsx                  # 404 page
│   │   └── Settings.tsx                  # User settings
│   │
│   ├── store/
│   │   ├── index.ts                      # Redux store config with persist
│   │   └── slices/
│   │       ├── authSlice.ts              # Authentication state (user, role)
│   │       ├── dataSlice.ts              # ★ All entities CRUD (exams, questions, attempts, etc.)
│   │       ├── examSlice.ts              # Active exam session state (timer, answers, navigation)
│   │       └── uiSlice.ts               # UI state (theme, sidebar)
│   │
│   ├── test/
│   │   ├── example.test.ts              # Example test
│   │   └── setup.ts                     # Vitest setup
│   │
│   ├── App.tsx                          # Root router with lazy-loaded routes
│   ├── App.css                          # Global styles
│   ├── index.css                        # Tailwind + design tokens (CSS variables)
│   ├── main.tsx                         # Entry point (Redux Provider + PersistGate)
│   └── vite-env.d.ts                    # Vite type declarations
│
├── .lovable/
│   └── plan.md                          # Project roadmap
│
├── components.json                      # shadcn/ui configuration
├── eslint.config.js                     # ESLint configuration
├── index.html                           # HTML entry point
├── package.json                         # Dependencies
├── postcss.config.js                    # PostCSS + Tailwind
├── tailwind.config.ts                   # Tailwind theme + design tokens
├── tsconfig.json                        # TypeScript configuration
├── vite.config.ts                       # Vite configuration
└── vitest.config.ts                     # Vitest test runner config
```

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        BROWSER (Client)                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────────┐    │
│  │  React UI    │──▶│  Redux Store │──▶│  Redux Persist   │    │
│  │  (Components)│   │  (State)     │   │  (localStorage)  │    │
│  └──────┬───────┘   └──────────────┘   └──────────────────┘    │
│         │                                                       │
│         │  Every keystroke                                      │
│         ▼                                                       │
│  ┌──────────────────────────────────┐                           │
│  │  IndexedDB (ExamShieldDB v2)    │ ◀── Single Source of      │
│  │  ├── answers (per question)     │      Truth for Answers     │
│  │  └── connectionLogs (events)    │                            │
│  └──────────────┬───────────────────┘                           │
│                 │                                                │
│                 │  On reconnect                                  │
│                 ▼                                                │
│  ┌──────────────────────────────────┐                           │
│  │  useOfflineSync Hook            │                            │
│  │  ├── Hydrate on mount           │                            │
│  │  ├── Persist on keystroke       │                            │
│  │  ├── Auto-sync on reconnect     │                            │
│  │  └── Log connection events      │                            │
│  └──────────────────────────────────┘                           │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Data Flow (Answer Lifecycle)

```
Student types answer
       │
       ▼
┌─────────────────┐
│ 1. Update Redux │ ← Immediate UI feedback
│    (examSlice)  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ 2. Write to     │ ← Durable persistence
│    IndexedDB    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ 3. Status Check │
│  Online? → ✓    │
│  Offline? → ⏳   │
└────────┬────────┘
         │ (on reconnect)
         ▼
┌─────────────────┐
│ 4. Auto-sync    │ ← Mark all as "synced"
│    to server    │
└─────────────────┘
```

---

## Role-Based Access

| Feature | Student | Instructor | Admin |
|---|:---:|:---:|:---:|
| Take Exams | ✅ | — | — |
| Write Answers (IndexedDB) | ✅ | — | — |
| Auto-sync Answers | ✅ | — | — |
| View Own Results | ✅ | — | — |
| Create/Edit Exams | — | ✅ | — |
| Manage Question Bank | — | ✅ | — |
| AI Question Generator | — | ✅ | — |
| Monitor Live Exams | — | ✅ | — |
| View Student Responses | — | ✅ | — |
| View Audit Logs | — | ✅ | ✅ |
| Course Materials | — | ✅ | — |
| System Health Dashboard | — | — | ✅ |
| User Management | — | — | ✅ |
| Blockchain Verification | — | — | ✅ |
| Offline Demo Tool | — | — | ✅ |

---

## Application Flow

### 1. Landing Page → Login

```
User visits /
  │
  ├── Views landing page (hero, features, testimonials, stats)
  │
  └── Clicks "Get Started" or "Login"
        │
        ▼
      /login
        │
        ├── Selects role: Student / Instructor / Admin
        ├── Enters credentials (mock auth — any input works)
        └── Redirected to role-specific dashboard
```

### 2. Instructor Flow (Exam Creation → Student Visibility)

```
Instructor logs in
  │
  ▼
/instructor/dashboard
  │
  ├── Views overview stats (active exams, students, completion rates)
  │
  ├── /instructor/exams ──────── View all exams, Edit, Delete, Archive, Duplicate
  │       │
  │       └── /instructor/exams/new ── Create new exam with questions
  │
  ├── /instructor/questions ──── Global question bank (CRUD)
  │
  ├── /instructor/ai-generator ─ AI-powered question generation
  │
  ├── /instructor/monitor ────── Live session monitoring + integrity alerts
  │
  ├── /instructor/responses ──── View submitted student attempts + answers
  │
  ├── /instructor/materials ──── Upload/manage course materials
  │
  └── /instructor/audit ──────── Tamper-proof audit log with hash verification
```

### 3. Student Flow (Exam Taking — Offline-First)

```
Student logs in
  │
  ▼
/student/dashboard
  │
  ├── Views upcoming exams, recent results
  │
  ├── /student/exams ──── Lists available exams (created by instructors)
  │       │
  │       └── Clicks "Start Exam"
  │             │
  │             ▼
  │           /exam/:id ──── ★ OFFLINE-FIRST EXAM PAGE
  │             │
  │             ├── Timer starts (countdown from exam duration)
  │             ├── Question palette sidebar (answered/unanswered/flagged)
  │             ├── MCQ, True/False, Essay question types
  │             │
  │             ├── ON EVERY KEYSTROKE:
  │             │   ├── 1. Redux state updated (instant UI)
  │             │   ├── 2. IndexedDB write (durable persistence)
  │             │   └── 3. Status: "✓ Sent" or "⏳ Saved locally"
  │             │
  │             ├── IF OFFLINE:
  │             │   ├── 🔴 Banner: "You are offline. Answers saved locally."
  │             │   ├── All inputs remain enabled
  │             │   ├── Submit button disabled
  │             │   └── Pending sync counter visible
  │             │
  │             ├── IF PAGE REFRESHED (online or offline):
  │             │   ├── Answers rehydrated from IndexedDB
  │             │   └── Exam resumes from same state
  │             │
  │             ├── IF BACK ONLINE:
  │             │   ├── 🟢 Banner: "Back online — syncing answers…"
  │             │   ├── Auto-sync all pending answers
  │             │   └── Status animates to "✓ Sent"
  │             │
  │             └── Clicks "Submit Exam"
  │                   │
  │                   ▼
  │                 /exam/:id/complete
  │                   ├── Score calculated
  │                   ├── Blockchain hash generated
  │                   ├── ExamAttempt saved to Redux (persisted)
  │                   └── Audit events logged
  │
  └── /student/results ──── View past scores + blockchain verification
```

### 4. Admin Flow

```
Admin logs in
  │
  ▼
/admin/dashboard
  │
  ├── System health monitoring (active sessions, sync success, uptime)
  ├── User lifecycle management (CRUD with role assignments)
  ├── Blockchain verification panel
  └── /admin/offline-demo ── Standalone offline persistence demo tool
```

---

## Offline-First Architecture

### IndexedDB Schema (`ExamShieldDB` v3)

**`answers` store** — Primary key: `id`

| Field | Type | Description |
|---|---|---|
| `id` | `string` | Composite key: `${attemptId}_${questionId}` |
| `attemptId` | `string` | Exam attempt identifier |
| `studentId` | `string` | Student user ID |
| `questionId` | `string` | Question identifier |
| `answer` | `string` | Student's answer (stringified for MCQ indices) |
| `lastUpdated` | `number` | Unix timestamp of last edit |
| `status` | `"synced" \| "pending"` | Sync state |

**Indexes:** `by-attempt`, `by-status`, `by-student`

**`connectionLogs` store** — Primary key: `id`

| Field | Type | Description |
|---|---|---|
| `id` | `string` | UUID |
| `studentId` | `string` | Student user ID |
| `attemptId` | `string` | Exam attempt identifier |
| `event` | `"offline" \| "online"` | Network event type |
| `timestamp` | `number` | Unix timestamp |

**Indexes:** `by-attempt`, `by-student`

**`examState` store** — Primary key: `attemptId` (NEW in v3)

| Field | Type | Description |
|---|---|---|
| `attemptId` | `string` | Exam attempt identifier |
| `remainingTime` | `number` | Remaining seconds on timer |
| `lastSeenAt` | `number` | Unix timestamp when state was saved |
| `currentQuestionIndex` | `number` | Current question index |

### Timer Persistence (App Crash/Refresh Recovery)

ExamShield distinguishes between:

1. **Network-only failures** (Wi-Fi off, app still running):
   - Timer continues normally
   - Answers save to IndexedDB with `status: "pending"`
   - Banner: "🔴 You are offline. Answers saved locally. Timer continues."

2. **Application interruptions** (page refresh, browser crash):
   - Timer pauses when the app closes
   - `remainingTime` and `lastSeenAt` are persisted to IndexedDB
   - On reload:
     - Answers rehydrated from IndexedDB
     - Timer restored with grace period logic:
       - If downtime ≤ 30 seconds → no time deduction
       - If downtime > 30 seconds → subtract excess downtime
   - Banner: "🔄 Session restored — timer resumed with 30s grace period"

### Sync Lifecycle

```
┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐
│  TYPING  │────▶│  SAVED   │────▶│ OFFLINE  │────▶│  SYNCED  │
│          │     │ (IDB)    │     │ (pending)│     │ (✓ Sent) │
└──────────┘     └──────────┘     └──────────┘     └──────────┘
                       │                                 ▲
                       │        On reconnect             │
                       └─────────────────────────────────┘
                              (auto-sync)
```

### Key Hooks

**`useOfflineSync`** — Answer persistence and network sync

```typescript
const {
  isOnline,       // Current network status
  isHydrated,     // Whether IndexedDB data has been loaded
  hydratedAnswers,// Answers restored from IndexedDB
  pendingSync,    // Count of unsynced answers
  isSyncing,      // Whether sync is in progress
  persistAnswer,  // Save answer to IndexedDB
} = useOfflineSync({ attemptId, studentId });
```

**`useExamPersistence`** — Timer and progress persistence

```typescript
const { clearState } = useExamPersistence({
  attemptId,
  remainingTime,
  currentQuestionIndex,
  gracePeriod: 30, // seconds
  onRestore: (restoredTime, restoredIndex) => {
    // Called when session is restored after crash/refresh
  },
});
```

---

## State Management

### Redux Store Structure

```
store/
├── auth     ← Persisted (localStorage)
│   ├── user: User | null
│   ├── role: "student" | "instructor" | "admin"
│   └── isAuthenticated: boolean
│
├── exam     ← Volatile (reset per exam session)
│   ├── currentExam: Exam
│   ├── questions: Question[]
│   ├── currentQuestionIndex: number
│   ├── answers: Record<string, string | number>
│   ├── flaggedQuestions: string[]
│   ├── timeRemaining: number
│   ├── examStatus: "idle" | "in-progress" | "submitted"
│   ├── saveStatus: "saved" | "saving" | "offline"
│   └── direction: 1 | -1
│
├── data     ← Persisted (localStorage)
│   ├── exams: Exam[]
│   ├── questions: Question[]
│   ├── examAttempts: ExamAttempt[]
│   ├── auditEvents: AuditEvent[]
│   ├── integrityAlerts: IntegrityAlert[]
│   ├── blockchainRecords: BlockchainRecord[]
│   └── courseMaterials: CourseMaterial[]
│
└── ui       ← Volatile
    └── theme: "light" | "dark"
```

### Persistence Strategy

| Store | Persistence | Method |
|---|---|---|
| `auth` | ✅ Persisted | Redux Persist → localStorage |
| `data` | ✅ Persisted | Redux Persist → localStorage |
| `exam` | ❌ Volatile | Reset per session (IndexedDB handles durability) |
| `ui` | ❌ Volatile | Theme read from localStorage on boot |
| **Answers** | ✅ Persisted | **IndexedDB** (single source of truth) |

---

## Data Model

### Core Entities

```typescript
User          { id, name, email, role, avatar, status }
Exam          { id, title, description, duration, totalQuestions, status, date, instructorId, courseCode }
Question      { id, examId, type, text, options?, correctAnswer?, difficulty, points }
ExamAttempt   { id, examId, studentId, score, totalScore, submittedAt, answers, blockchainHash?, txHash? }
AuditEvent    { id, attemptId, studentId, type, timestamp, details, hash }
CourseMaterial{ id, title, description, fileName, fileType, fileSize, fileData?, courseCode, uploadedBy, uploadedAt }
IntegrityAlert{ id, studentName, examTitle, message, severity, timestamp }
BlockchainRecord{ id, studentName, examTitle, hash, txHash, timestamp }
```

---

## Pages & Routes

| Route | Component | Auth | Role | Description |
|---|---|:---:|---|---|
| `/` | `Index` | — | Public | Landing page |
| `/login` | `Login` | — | Public | Role-based login |
| `/student/dashboard` | `student/Dashboard` | ✅ | Student | Student overview |
| `/student/exams` | `student/Exams` | ✅ | Student | Available exams |
| `/student/results` | `student/Results` | ✅ | Student | Past results |
| `/instructor/dashboard` | `instructor/Dashboard` | ✅ | Instructor | Instructor overview |
| `/instructor/exams` | `instructor/Exams` | ✅ | Instructor | Exam management |
| `/instructor/exams/new` | `instructor/ExamBuilder` | ✅ | Instructor | Create new exam |
| `/instructor/questions` | `instructor/QuestionBank` | ✅ | Instructor | Question repository |
| `/instructor/ai-generator` | `instructor/AIQuestionGenerator` | ✅ | Instructor | AI question creation |
| `/instructor/monitor` | `instructor/Monitor` | ✅ | Instructor | Live monitoring |
| `/instructor/responses` | `instructor/StudentResponses` | ✅ | Instructor | View submissions |
| `/instructor/materials` | `instructor/CourseMaterials` | ✅ | Instructor | Course files |
| `/instructor/audit` | `instructor/AuditLogs` | ✅ | Instructor | Audit trail |
| `/admin/dashboard` | `admin/Dashboard` | ✅ | Admin | System health |
| `/admin/offline-demo` | `instructor/OfflineDemo` | ✅ | Admin | Offline demo tool |
| `/exam/:id` | `exam/TakeExam` | ✅ | Any | ★ Take exam (offline-first) |
| `/exam/:id/complete` | `exam/ExamComplete` | ✅ | Any | Post-submission |
| `/settings` | `Settings` | ✅ | Any | User settings |
| `*` | `NotFound` | — | — | 404 |

---

## Key Components

### `TakeExam.tsx` — The Heart of ExamShield

The exam-taking page implements the complete offline-first lifecycle:

- **Sidebar:** Timer, question palette (answered/unanswered/flagged), sync status, submit button
- **Main Area:** Question display with MCQ, True/False, and Essay inputs
- **Offline Banner:** Animated banner showing real-time connectivity status
- **Answer Handler:** `UI → IndexedDB → Redux` write order on every interaction
- **Submit Guard:** Disabled when offline to ensure integrity
- **Hydration:** On mount, answers are loaded from IndexedDB and injected into Redux

### `useOfflineSync.ts` — Offline Sync Engine

- Listens to `online`/`offline` browser events
- Logs connection events to IndexedDB for instructor/admin auditing
- Hydrates React state from IndexedDB on mount (refresh recovery)
- Persists every answer to IndexedDB with pending/synced status
- Auto-syncs all pending answers when connectivity returns

### `indexedDb.ts` — Storage Layer

Promise-based wrapper over IndexedDB using the `idb` library:
- `saveAnswer()` — Upsert answer on every keystroke
- `getAnswersByAttempt()` — Rehydrate on page load
- `markAllSynced()` — Batch update after successful sync
- `addConnectionLog()` — Track network events
- `getPendingCount()` — Count unsynced answers

---

## Fullscreen Lockdown Feature

ExamShield enforces **fullscreen mode** during exams to maintain exam integrity and prevent access to unauthorized resources.

### How It Works

1. **Pre-Exam Confirmation**: After camera/microphone permissions, students must acknowledge fullscreen requirements
2. **Mandatory Fullscreen**: Exam timer only starts after fullscreen is activated
3. **Continuous Monitoring**: Real-time detection of fullscreen exits via multiple methods:
   - Fullscreen API events
   - ESC and F11 key blocking
   - Tab visibility monitoring
   - Window blur detection
4. **Progressive Enforcement**:
   - **First Exit**: Warning modal with 10-second countdown to return
   - **Second Exit**: Automatic exam termination and submission
5. **Tamper-Proof Logging**: All fullscreen events logged to audit trail

### Key Components

- **FullscreenConfirmModal**: Pre-exam acknowledgment and browser compatibility checking
- **FullscreenExitWarningModal**: First violation warning with countdown
- **FullscreenStatusIndicator**: Real-time fullscreen status display
- **useFullscreenLockdown**: Core monitoring hook with cross-browser support

### Browser Support

| Browser | Support | Notes |
|---------|---------|-------|
| Chrome 90+ | ✅ Full | Recommended |
| Firefox 88+ | ✅ Full | Recommended |
| Edge 90+ | ✅ Full | Recommended |
| Safari 13+ | ⚠️ Limited | iOS restrictions apply |

### Mobile Considerations

- Limited fullscreen API support on mobile browsers
- Alternative monitoring via visibility change events
- Desktop browsers strongly recommended for exams

### Documentation

- **Detailed Guide**: See [FULLSCREEN-LOCKDOWN-FEATURE.md](FULLSCREEN-LOCKDOWN-FEATURE.md)
- **Quick Start**: See [FULLSCREEN-QUICKSTART.md](FULLSCREEN-QUICKSTART.md)

---

## Getting Started

### Prerequisites

- Node.js 18+ (recommended: use [nvm](https://github.com/nvm-sh/nvm))
- npm or bun

### Installation

```bash
# Clone the repository
git clone <YOUR_GIT_URL>
cd examshield-pro

# Install dependencies (required for ID verification: react-webcam, @vladmandic/face-api)
npm install

# Start development server
npm run dev
```

The app will be available at `http://localhost:8080`.

**If you see errors like “Failed to resolve import react-webcam” or “@vladmandic/face-api”:**  
The packages are listed in `package.json` but may not be in `node_modules`. From the **frontend/examshield-pro** folder run:

```bash
npm install
```

Use **PowerShell** or **Command Prompt** if Git Bash fails. This installs `react-webcam` and `@vladmandic/face-api` (used for ID verification / selfie capture).

### Demo Credentials

The app uses mock authentication — select any role and enter any credentials:

| Role | Dashboard Route |
|---|---|
| **Student** | `/student/dashboard` |
| **Instructor** | `/instructor/dashboard` |
| **Admin** | `/admin/dashboard` |

### Testing Offline Mode

1. Log in as **Student**
2. Navigate to **My Exams** → Start an exam
3. Answer 2–3 questions (status shows "✓ Sent")
4. Open DevTools → Network tab → Toggle **Offline** (or turn off Wi-Fi)
5. Answer more questions → Status shows "⏳ Saved locally"
6. Refresh the page → All answers are restored
7. Go back online → Answers auto-sync to "✓ Sent"

---

## License

This project is part of an academic demonstration. All rights reserved.
