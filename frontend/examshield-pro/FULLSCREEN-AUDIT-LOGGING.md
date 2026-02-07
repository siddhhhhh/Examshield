# Fullscreen Audit Logging & Instructor Notifications

## Overview

All fullscreen lockdown activities are automatically logged to a tamper-proof audit trail and generate real-time notifications for instructors. This document explains the complete audit logging flow and how instructors can monitor student compliance.

---

## Audit Events Logged

### Event Types

All fullscreen-related events are logged with the following audit event types:

| Event Type | When Logged | Severity | Details |
|------------|-------------|----------|---------|
| `fullscreen-requested` | Student clicks "Enter Fullscreen & Start Exam" | Info | Captures student's intent to enter fullscreen |
| `fullscreen-entered` | Browser successfully enters fullscreen mode | Success | Confirms fullscreen activation and exam start |
| `fullscreen-exit-attempt` | Student exits fullscreen (ESC, browser controls, etc.) | Warning/Critical | Logs each exit attempt with violation count |
| `fullscreen-warning-shown` | Warning modal displayed to student | Warning | First exit - warning acknowledgment |
| `exam-terminated-fullscreen` | Exam auto-submitted due to violations | Critical | Final event before termination |

---

## Event Flow Example

### Scenario: Student Takes Exam with One Accidental Exit

```
Timeline of Audit Events:

┌─────────────────────────────────────────────────────────────────┐
│ 1. fullscreen-requested                                         │
│    Time: 2026-02-08 10:00:00                                    │
│    Details: Student clicked 'Enter Fullscreen & Start Exam'    │
│             for "Midterm Exam - Computer Science"               │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│ 2. fullscreen-entered                                           │
│    Time: 2026-02-08 10:00:02                                    │
│    Details: Student successfully entered fullscreen mode and    │
│             exam timer started                                  │
└─────────────────────────────────────────────────────────────────┘
                            ↓
              [Student takes exam normally]
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│ 3. fullscreen-exit-attempt                                      │
│    Time: 2026-02-08 10:15:30                                    │
│    Details: Fullscreen exit detected. Violation #1.             │
│             Method: User exited fullscreen (ESC key, browser    │
│             controls, or window action).                        │
│             First warning will be issued.                       │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│ 4. fullscreen-warning-shown                                     │
│    Time: 2026-02-08 10:15:45                                    │
│    Details: Student acknowledged fullscreen exit warning and    │
│             returned to fullscreen. Warning count: 1.           │
│             Next exit will terminate exam.                      │
└─────────────────────────────────────────────────────────────────┘
                            ↓
        [Student completes exam without further issues]
```

### Scenario: Student Violates Twice - Exam Terminated

```
Timeline of Audit Events:

┌─────────────────────────────────────────────────────────────────┐
│ Events 1-4: Same as above (request, enter, exit, warning)      │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│ 5. fullscreen-exit-attempt                                      │
│    Time: 2026-02-08 10:25:10                                    │
│    Details: Fullscreen exit detected. Violation #2.             │
│             Method: User exited fullscreen (ESC key, browser    │
│             controls, or window action).                        │
│             Exam will be terminated.                            │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│ 6. exam-terminated-fullscreen                                   │
│    Time: 2026-02-08 10:25:11                                    │
│    Details: Exam termination initiated. Total violations: 2.    │
│             Reason: Multiple fullscreen exit attempts exceeded  │
│             allowed limit (1 warning, then termination).        │
│             Auto-submit in progress.                            │
└─────────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────────┐
│ 7. exam-terminated-fullscreen (Final submission event)         │
│    Time: 2026-02-08 10:25:12                                    │
│    Details: Exam auto-submitted due to fullscreen-violation.    │
│             15/30 questions answered. Score: 12/30.             │
│             Reason: Multiple fullscreen exit attempts           │
│             (2 violations).                                     │
└─────────────────────────────────────────────────────────────────┘
```

---

## Data Stored in Each Audit Event

Each audit event contains:

```typescript
{
  id: string;                    // Unique event ID
  attemptId: string;             // Links to exam attempt
  studentId: string;             // Student identifier
  type: AuditEventType;          // Event type (see table above)
  timestamp: string;             // ISO 8601 timestamp
  details: string;               // Detailed description
  hash: string;                  // SHA-256 hash for tamper-proofing
}
```

### Example Audit Event

```json
{
  "id": "evt-abc123",
  "attemptId": "live-exam-456-student-789",
  "studentId": "student-789",
  "type": "fullscreen-exit-attempt",
  "timestamp": "2026-02-08T10:15:30.123Z",
  "details": "Fullscreen exit detected at 2026-02-08T10:15:30.123Z. Violation #1. Method: User exited fullscreen (ESC key, browser controls, or window action). First warning will be issued.",
  "hash": "a3f5b892c1d4e6f7..."
}
```

### Types of Detected Violations

**Fullscreen Exit Methods:**
- ESC key press (blocked but logged)
- F11 toggle (blocked but logged)
- Browser UI controls (minimize, restore, etc.)
- Window manager actions

**Tab/Window Switching:**
```json
{
  "type": "fullscreen-exit-attempt",
  "details": "Tab switched or window minimized detected at 2026-02-08T10:15:30.123Z. User attention diverted from exam."
}
```

**Focus Loss (User/App Switching):**
```json
{
  "type": "fullscreen-exit-attempt",
  "details": "Window focus lost at 2026-02-08T10:15:30.123Z. Possible user switching, Alt+Tab, or other application activated."
}
```

**DevTools Access Attempts:**
```json
{
  "type": "fullscreen-exit-attempt",
  "details": "Blocked DevTools access attempt (F12)"
}
```
```json
{
  "type": "fullscreen-exit-attempt",
  "details": "Blocked DevTools access attempt (Ctrl+Shift+I)"
}
```

**Tab Switching Attempts:**
```json
{
  "type": "fullscreen-exit-attempt",
  "details": "Blocked tab switching attempt (Ctrl+Tab)"
}
```

**Window Switching Attempts:**
```json
{
  "type": "fullscreen-exit-attempt",
  "details": "Blocked window switching attempt (Alt+Tab)"
}
```

All violation attempts are logged with exact timestamps and count toward the exit attempt limit.

---

## Instructor Notifications

### Integrity Alerts

When fullscreen violations occur, **Integrity Alerts** are automatically created to notify instructors:

#### Alert Severities

| Violation Type | Severity | Alert Message |
|----------------|----------|---------------|
| First Exit (Warning) | ⚠️ **Warning** | `[Student Name] exited fullscreen during [Exam Title]. Warning issued (1/1).` |
| Second Exit (Termination) | 🚨 **Critical** | `CRITICAL: [Student Name]'s exam "[Exam Title]" was automatically terminated due to multiple fullscreen exit attempts. Exam has been auto-submitted.` |

### Where Instructors See Notifications

#### 1. Live Exam Monitor (`/instructor/monitor`)

Real-time display of integrity alerts:

```
┌──────────────────────────────────────────────────────────────┐
│ Integrity Alerts (2)                                         │
├──────────────────────────────────────────────────────────────┤
│ 🚨 CRITICAL | 2026-02-08 10:25:12                           │
│ John Doe — Midterm Exam - Computer Science                   │
│ CRITICAL: John Doe's exam "Midterm Exam - Computer Science" │
│ was automatically terminated due to multiple fullscreen      │
│ exit attempts. Exam has been auto-submitted.                 │
├──────────────────────────────────────────────────────────────┤
│ ⚠️ WARNING | 2026-02-08 10:15:45                            │
│ Jane Smith — Final Exam - Mathematics                        │
│ Jane Smith exited fullscreen during Final Exam - Mathematics│
│ Warning issued (1/1).                                        │
└──────────────────────────────────────────────────────────────┘
```

#### 2. Audit Log Viewer (`/instructor/audit-logs`)

Detailed event timeline for each student:

- Select student to view their complete audit trail
- Filter events by type (show only fullscreen events)
- View exact timestamps and sequencing
- Verify hash chain integrity

**Event Display in Audit Logs:**

```
┌──────────────────────────────────────────────────────────────┐
│ John Doe - Audit Events                                      │
├──────────────────────────────────────────────────────────────┤
│ 🔴 ⚠️ Fullscreen Exit | 10:25:10                            │
│    Fullscreen exit detected. Violation #2.                   │
│    Method: User exited fullscreen (ESC key)                  │
│    Exam will be terminated.                                  │
├──────────────────────────────────────────────────────────────┤
│ 🔴 🚫 Exam Terminated | 10:25:11                            │
│    Exam termination initiated. Total violations: 2.          │
│    Reason: Multiple fullscreen exit attempts exceeded limit  │
├──────────────────────────────────────────────────────────────┤
│ 🔴 🚫 Exam Terminated | 10:25:12                            │
│    Exam auto-submitted. 15/30 answered. Score: 12/30.       │
└──────────────────────────────────────────────────────────────┘
```

#### 3. Student Responses Page (`/instructor/student-responses`)

Exam attempts with violation badges:

```
┌──────────────────────────────────────────────────────────────┐
│ John Doe                                                      │
│ Midterm Exam - Computer Science                              │
│ Score: 12/30 (40%)                                           │
│ Status: Auto-submitted [🔴 Fullscreen Violation]            │
│ Submitted: 2026-02-08 10:25:12                               │
└──────────────────────────────────────────────────────────────┘
```

---

## Accessing Audit Logs as Instructor

### Step 1: Navigate to Audit Logs

1. Log in as Instructor
2. Go to Dashboard → **Audit Logs** (in sidebar)
3. You'll see a list of all students

### Step 2: Select Student

1. Click on a student's card
2. View their complete audit trail sorted by timestamp

### Step 3: Filter Events

1. Use the search box to filter by event type:
   - Search `"fullscreen"` to see all fullscreen-related events
   - Search `"exit"` to see exit attempts
   - Search `"terminated"` to see terminations

### Step 4: Verify Event Sequence

1. Review timestamps to ensure proper sequence
2. Check details for context (which violation, when, why)
3. Verify hash chain integrity with the "Verify Hash Chain" button

### Step 5: Review Integrity Alerts

1. Navigate to **Live Monitor** page
2. Scroll to "Integrity Alerts" section
3. See real-time notifications for all students
4. Sort by severity (Critical first)

---

## Event Timestamps & Sequencing

All events are logged with **ISO 8601 timestamps** in UTC format:

```
2026-02-08T10:15:30.123Z
```

### Timestamp Accuracy

- **Precision**: Millisecond accuracy
- **Timezone**: UTC (converted to local time in UI)
- **Ordering**: Events sorted chronologically
- **Sequence**: Each event has a unique timestamp

### Example Event Sequence

```
10:00:00.000 - fullscreen-requested
10:00:02.123 - fullscreen-entered
10:15:30.456 - fullscreen-exit-attempt (Violation #1)
10:15:45.789 - fullscreen-warning-shown
10:25:10.012 - fullscreen-exit-attempt (Violation #2)
10:25:11.345 - exam-terminated-fullscreen (Initiated)
10:25:12.678 - exam-terminated-fullscreen (Submitted)
```

---

## Tamper-Proof Logging

### Hash Chain Verification

Each audit event includes a **SHA-256 hash** for tamper-proofing:

```typescript
hash = SHA256(attemptId + studentId + type + timestamp + details)
```

**Why This Matters:**
- Events cannot be modified after creation
- Sequence cannot be altered
- Missing events are detectable
- Instructor can verify integrity

### Verifying Hash Chain

1. Go to Audit Logs page
2. Select a student
3. Click **"Verify Hash Chain"** button
4. System validates all hashes
5. Result: ✅ Valid or ❌ Invalid

---

## Integration with Existing Systems

### Blockchain Submission Records

When an exam is terminated due to fullscreen violations:

1. **Exam Attempt** is created with:
   - Status: `"auto-submitted"`
   - Answers: All completed answers up to termination
   - Score: Auto-graded based on answered questions
   - Blockchain hash: Generated for immutable record

2. **Audit Event** is created with termination details

3. **Integrity Alert** is created (Critical severity)

4. **Blockchain Record** is generated (optional) for immutable proof

---

## API / Data Access

### Querying Audit Events

Instructors can access audit events via:

**Redux Selector:**
```typescript
const { auditEvents } = useAppSelector((s) => s.data);
```

**Filter by Student:**
```typescript
const studentEvents = auditEvents.filter(
  (e) => e.studentId === "student-123"
);
```

**Filter by Type:**
```typescript
const fullscreenEvents = auditEvents.filter(
  (e) => e.type.includes("fullscreen")
);
```

**Filter by Exam Attempt:**
```typescript
const attemptEvents = auditEvents.filter(
  (e) => e.attemptId === "live-exam-456-student-789"
);
```

---

## Notification Examples

### Real-Time Notification Flow

#### When First Exit Occurs:

**Student sees:**
```
⚠️ Warning Modal
"You have attempted to exit fullscreen mode. This is your only warning."
[10-second countdown]
[Return to Fullscreen button]
```

**Instructor sees (in Live Monitor):**
```
⚠️ WARNING | Jane Smith — Final Exam
Jane Smith exited fullscreen during Final Exam. Warning issued (1/1).
```

**Audit log records:**
```
fullscreen-exit-attempt    | 10:15:30 | Violation #1
fullscreen-warning-shown   | 10:15:45 | Warning acknowledged
```

---

#### When Second Exit Occurs:

**Student sees:**
```
Toast Notification: "Exam Terminated"
"Your exam has been terminated due to multiple fullscreen exit attempts."

[Redirected to dashboard]
Dashboard Banner: "Your exam was terminated because you exited fullscreen mode."
```

**Instructor sees (in Live Monitor):**
```
🚨 CRITICAL | John Doe — Midterm Exam
CRITICAL: John Doe's exam "Midterm Exam" was automatically terminated
due to multiple fullscreen exit attempts. Exam has been auto-submitted.
```

**Audit log records:**
```
fullscreen-exit-attempt          | 10:25:10 | Violation #2
exam-terminated-fullscreen       | 10:25:11 | Termination initiated
exam-terminated-fullscreen       | 10:25:12 | Auto-submitted (final)
```

---

## Troubleshooting Audit Logs

### Event Not Appearing

**Possible Causes:**
- Browser blocked logging (check console)
- Redux state not persisted
- Network issue (offline mode)

**Solution:**
- Check browser console
<- Verify Redux DevTools (if enabled)
- Check IndexedDB for persisted events

### Timestamp Out of Order

**Possible Causes:**
- Client clock skew
- Multiple devices with different times

**Solution:**
- Events are timestamped on client side
- Rely on event sequence rather than absolute time
- Consider server-side timestamp validation (future enhancement)

### Hash Chain Invalid

**Possible Causes:**
- Event modified after creation (tamper detected)
- Missing event in chain

**Solution:**
- Review audit log carefully
- Check for suspicious modifications
- Flag for manual review

---

## Summary

### What Gets Logged

✅ All fullscreen request/entry events  
✅ Every fullscreen exit attempt with violation count  
✅ Warning modal displays  
✅ Exam termination events  
✅ Auto-submission details  

### What Instructors See

✅ Real-time integrity alerts in Live Monitor  
✅ Detailed event timeline in Audit Logs  
✅ Violation badges on exam attempts  
✅ Hash-verified tamper-proof logs  

### Event Sequence Guarantee

✅ Exact timestamps (millisecond precision)  
✅ Proper ordering  
✅ No missing events  
✅ Tamper-proof with SHA-256 hashing  

---

## Related Documentation

- **Technical Implementation**: [FULLSCREEN-LOCKDOWN-FEATURE.md](FULLSCREEN-LOCKDOWN-FEATURE.md)
- **Quick Start Guide**: [FULLSCREEN-QUICKSTART.md](FULLSCREEN-QUICKSTART.md)
- **Main README**: [README.md](README.md)

---

**Last Updated**: February 8, 2026  
**Status**: Production Ready  
**Version**: 1.0.0  
