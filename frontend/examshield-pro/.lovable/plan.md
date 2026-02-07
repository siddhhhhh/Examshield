

# ExamShield — Premium Online Examination Platform

## Overview
A visually stunning, fully frontend examination platform with three role-based dashboards (Student, Instructor, Admin), a complete exam-taking interface with fault-tolerance indicators, and premium animations throughout. All data will be mocked for demo purposes, with code structured for easy backend integration later.

---

## Phase 1: Foundation & Design System

### Custom Theme & Design Tokens
- Custom color palette: Deep Blue primary (#2563EB), Purple secondary (#9333EA), Success green, Warning amber, Error red
- Gradient backgrounds (slate-50 to blue-50), white cards with hover-lift shadows
- Inter font with clear typographic hierarchy
- Dark mode support with theme toggle (persisted in localStorage)

### Global Layout & Navigation
- Responsive sidebar navigation (desktop) / hamburger menu (mobile)
- Role-based navigation: Student, Instructor, Admin sections
- Persistent status bar (top-right): network indicator (green/yellow/red dot), sync status, session timer
- Animated page transitions using Framer Motion (fade + slide up, staggered children)

### Shared Components
- Loading skeletons with shimmer effect for all async data areas
- Toast notification system (slide-in from right)
- Error boundaries with friendly illustrations
- Offline indicator banner (yellow when offline, green when synced)
- Cookie consent banner (bottom)

---

## Phase 2: Landing & Authentication Pages

### Landing Page (/)
- Animated hero section: "ExamShield — Fair, Tamper-Proof, Resilient" with animated shield icon
- Three feature cards: Fault Tolerance, Fairness, Blockchain-Verified (with hover glow)
- Call-to-action: Login / Sign Up buttons with hover animations
- Gradient background with slow-shifting animation

### Login Page (/login)
- Split-screen layout: Left side with gradient + testimonials carousel, Right side with login form
- Email/password inputs with Zod validation and animated error states
- "Remember me" checkbox, "Forgot password?" link
- Role selector for demo purposes (Student / Instructor / Admin)

---

## Phase 3: Student Experience

### Student Dashboard (/student/dashboard)
- Hero: "Welcome back, [Name]! 🎓" with rotating motivational quotes
- Upcoming exams grid — cards showing exam title, date, duration, status badge (with hover lift)
- Past attempts history with animated circular progress indicators for scores
- Stats row: Total exams taken, Average score, Completion rate (animated counters)
- Prominent "Resume Exam" button with pulse animation when exam is in progress
- Offline status indicator banner

### Pre-Exam Screen
- Exam instructions card (scrollable) with "I agree to terms" checkbox
- System check indicators: Internet (green/red dot), Browser compatibility badge
- "Start Exam" button — animated, disabled until agreement is checked
- Countdown timer if exam hasn't started yet

### Exam-Taking Interface (/exam/:id) — THE STAR FEATURE
**Desktop Layout:**
- Left sidebar (25%): Exam title, large animated countdown timer, question palette grid (color-coded: green=answered, gray=unanswered, blue=current, orange=flagged), save status indicator, Submit button
- Main content (75%): Question counter, large readable question text, answer options (MCQ radio buttons with hover animations, Essay textarea), Previous/Next navigation with keyboard shortcut hints, Flag for review checkbox

**Mobile Layout:**
- Full-width question card with swipe gestures for navigation
- Bottom navigation bar: Timer, Question palette (bottom sheet), Submit
- Touch-friendly 44×44px minimum button targets

**Fault-Tolerance Indicators:**
- Timer pulses red when <5 minutes remain
- Answer selection: smooth color transition + checkmark animation
- Save status: "All changes saved ✓" / "Saving..." / "Offline — buffered" with animated transitions
- Yellow border pulse on viewport when offline
- Grace period notification modal
- Crash recovery dialog: "Your session was interrupted. Resume?" with [Resume] / [Start Over]
- Network loss modal with auto-retry countdown

### Post-Exam / Results Screen (/exam/:id/results)
- Confetti burst animation on successful submission 🎉
- "Exam Submitted Successfully!" with animated checkmark
- Submission receipt card: Submission ID, timestamp, blockchain transaction link
- "View on Blockchain Explorer" button (opens simulated Etherscan link)
- Score card with animated reveal
- Question-by-question breakdown (accordion with correct/incorrect indicators)
- Motivational message + "Back to Dashboard" button

---

## Phase 4: Instructor Experience

### Instructor Dashboard (/instructor/dashboard)
- Quick stats cards: Active exams, Total students, Avg completion rate (animated counters)
- Exam management table: Create / Edit / Publish / Archive actions with status badges
- Question bank section: Filterable by difficulty, searchable
- Analytics preview: Score distribution chart, item difficulty chart
- Integrity alerts feed with severity badges (Info / Warning / Critical)

### Exam Builder (/instructor/exams/new)
- Multi-step wizard with animated progress bar:
  1. **Basic Info**: Title, description, duration picker
  2. **Questions**: Select from question bank, drag-drop ordering, difficulty balance visualizer
  3. **Settings**: Randomization toggles, grace period slider, accommodation options
  4. **Review & Publish**: Full preview mode with publish confirmation

### Live Exam Monitor (/instructor/exams/:id/monitor)
- Real-time student status grid — cards with: student name + avatar, progress bar, status (Active/Offline/Submitted color-coded), last activity timestamp, integrity flag icon
- Filter tabs: All, Active, Flagged, Submitted
- Export results button with CSV download animation

### Audit Log Viewer (/instructor/audit/:attemptId)
- Vertical timeline visualization with event type icons
- Event filters: All, Resumes, Offline periods, Answers, Submits
- "Verify Chain Integrity" button (runs simulated check, shows checkmark/error)
- Expandable event details with JSON syntax highlighting

---

## Phase 5: Admin Experience

### Admin Dashboard (/admin/dashboard)
- System health KPI cards (animated counters): Active sessions, Sync failure rate, Audit log status, Uptime %
- Charts section: Exam frequency bar chart, Score distribution histogram, Integrity flags over time (line chart) — using Recharts
- User management table: Avatar, Name, Email, Role badge, Status toggle, Actions dropdown
- Accommodation requests approval queue
- Blockchain verification panel: Latest anchored submission hashes with Etherscan-style links, "Anchor New Batch" button, Hash verification tool

### User Management
- Searchable, filterable user table
- Bulk actions: Activate, Deactivate, Send invitation
- Add user modal with role selector and accommodation settings

---

## Phase 6: Polish & Delighters

### Animations (Framer Motion)
- All page transitions: fade + slide up on mount
- List animations: staggered children entry
- Button hover: lift + shadow increase
- Card hover: scale 1.02 + subtle glow
- Input focus: border color animation
- Timer: flip/pulse animation every second
- Progress bars: smooth width transitions
- Confetti on exam submit
- Shimmer on "All saved" indicator
- Gradient background slow-shift animation

### Accessibility
- Full keyboard navigation with visible focus rings
- Keyboard shortcuts in exam view (Alt+N for next, Alt+P for previous)
- ARIA labels on all interactive elements
- Screen reader friendly status announcements

### Special Pages
- Custom animated loading screen with ExamShield logo + progress bar
- 404 page with illustration + "This page got lost during an exam crash" message
- Empty states with illustrations and helpful text throughout

### Responsive Design
- Mobile (<768px): Stacked layouts, bottom sheets, hamburger menu, simplified timers
- Tablet (768-1024px): 2-column grids, collapsible sidebars
- Desktop (>1024px): Full layouts with sidebars and multi-column grids

---

## Mock Data Layer
- Hardcoded demo data for all roles: sample exams, students, questions, results, audit events
- Simulated network status hooks (toggle-able for demo)
- Mock IndexedDB-style offline buffer indicators
- Simulated blockchain hashes and verification results
- All structured for easy replacement with real API calls later

