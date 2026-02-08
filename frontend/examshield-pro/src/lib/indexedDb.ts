/**
 * IndexedDB Wrapper for ExamShield Offline Answer Persistence
 *
 * Uses the `idb` library for a promise-based API over IndexedDB.
 * The "answers" object store is the single source of truth —
 * React state is always hydrated from here on page load.
 *
 * Also stores connection logs for instructor/admin visibility.
 */

import { openDB, type IDBPDatabase } from "idb";

// ── Schema ──────────────────────────────────────────────────
export interface StoredAnswer {
  /** Composite key: `${attemptId}_${questionId}` */
  id: string;
  attemptId: string;
  studentId: string;
  questionId: string;
  /** The student's answer (string for essay, stringified index for MCQ) */
  answer: string;
  /** Unix timestamp of last edit */
  lastUpdated: number;
  /** "synced" after server sync, "pending" while offline */
  status: "synced" | "pending";
}

export interface ConnectionLog {
  id: string;
  studentId: string;
  attemptId: string;
  event: "offline" | "online";
  timestamp: number;
}

// ── ExamState Schema (Timer Persistence) ────────────────────
export interface ExamState {
  attemptId: string;
  remainingTime: number;
  lastSeenAt: number;
  currentQuestionIndex: number;
  examId: string;
  exam?: any; // Store exam object for restoration
  questions?: any[]; // Store questions array for restoration
}

export interface OfflineAuditLog {
  id: string;
  attemptId: string;
  eventType: string;
  eventData: Record<string, unknown>;
  clientTimestamp: number;
  status: "pending" | "synced";
}

// ── Constants ───────────────────────────────────────────────
const DB_NAME = "ExamShieldDB";
const DB_VERSION = 4;
const ANSWERS_STORE = "answers";
const LOGS_STORE = "connectionLogs";
const EXAM_STATE_STORE = "examState";
const AUDIT_LOGS_STORE = "auditLogs";

// ── Singleton DB Instance ───────────────────────────────────
let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        // Create the "answers" object store with `id` as keyPath
        if (!db.objectStoreNames.contains(ANSWERS_STORE)) {
          const store = db.createObjectStore(ANSWERS_STORE, { keyPath: "id" });
          store.createIndex("by-attempt", "attemptId");
          store.createIndex("by-status", "status");
          store.createIndex("by-student", "studentId");
        }
        // Create the "connectionLogs" store
        if (!db.objectStoreNames.contains(LOGS_STORE)) {
          const logStore = db.createObjectStore(LOGS_STORE, { keyPath: "id" });
          logStore.createIndex("by-attempt", "attemptId");
          logStore.createIndex("by-student", "studentId");
        }
        // v3: Create the "examState" store for timer persistence
        if (!db.objectStoreNames.contains(EXAM_STATE_STORE)) {
          db.createObjectStore(EXAM_STATE_STORE, { keyPath: "attemptId" });
        }
        // v4: Create the "auditLogs" store for offline audit log storage
        if (!db.objectStoreNames.contains(AUDIT_LOGS_STORE)) {
          const auditStore = db.createObjectStore(AUDIT_LOGS_STORE, { keyPath: "id" });
          auditStore.createIndex("by-attempt", "attemptId");
          auditStore.createIndex("by-status", "status");
        }
      },
    });
  }
  return dbPromise;
}

// ── Answer CRUD ─────────────────────────────────────────────

/**
 * Save or update a single answer.
 * Called on every keystroke — IndexedDB handles upsert via put().
 */
export async function saveAnswer(answer: StoredAnswer): Promise<void> {
  const db = await getDb();
  await db.put(ANSWERS_STORE, answer);
}

/**
 * Retrieve all answers for a specific exam attempt.
 * Used to rehydrate React state on page load / refresh.
 */
export async function getAnswersByAttempt(
  attemptId: string
): Promise<StoredAnswer[]> {
  const db = await getDb();
  return db.getAllFromIndex(ANSWERS_STORE, "by-attempt", attemptId);
}

/**
 * Count answers that have not been synced yet.
 */
export async function getPendingCount(
  attemptId: string
): Promise<number> {
  const answers = await getAnswersByAttempt(attemptId);
  return answers.filter((a) => a.status === "pending").length;
}

/**
 * Mark all answers for an attempt as synced.
 * Called when connection is restored.
 */
export async function markAllSynced(attemptId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(ANSWERS_STORE, "readwrite");
  const store = tx.objectStore(tx.objectStoreNames[0]);
  const index = store.index("by-attempt");
  let cursor = await index.openCursor(attemptId);

  while (cursor) {
    if (cursor.value.status === "pending") {
      const record = { ...cursor.value, status: "synced" };
      await cursor.update(record);
    }
    cursor = await cursor.continue();
  }

  await tx.done;
}

/**
 * Delete all answers for an attempt (reset).
 */
export async function clearAttemptAnswers(attemptId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(ANSWERS_STORE, "readwrite");
  const store = tx.objectStore(tx.objectStoreNames[0]);
  const index = store.index("by-attempt");
  let cursor = await index.openCursor(attemptId);

  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }

  await tx.done;
}

/**
 * Get a single answer by composite id.
 */
export async function getAnswer(id: string): Promise<StoredAnswer | undefined> {
  const db = await getDb();
  return db.get(ANSWERS_STORE, id);
}

// ── Connection Logs ─────────────────────────────────────────

/**
 * Log an online/offline event for an exam attempt.
 */
export async function addConnectionLog(log: ConnectionLog): Promise<void> {
  const db = await getDb();
  await db.put(LOGS_STORE, log);
}

/**
 * Get all connection logs for an attempt.
 */
export async function getConnectionLogs(
  attemptId: string
): Promise<ConnectionLog[]> {
  const db = await getDb();
  return db.getAllFromIndex(LOGS_STORE, "by-attempt", attemptId);
}

/**
 * Get all connection logs for a student.
 */
export async function getConnectionLogsByStudent(
  studentId: string
): Promise<ConnectionLog[]> {
  const db = await getDb();
  return db.getAllFromIndex(LOGS_STORE, "by-student", studentId);
}

/**
 * Clear connection logs for an attempt.
 */
export async function clearConnectionLogs(attemptId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(LOGS_STORE, "readwrite");
  const store = tx.objectStore(tx.objectStoreNames[0]);
  const index = store.index("by-attempt");
  let cursor = await index.openCursor(attemptId);

  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }

  await tx.done;
}

// ── Exam State Persistence (Timer & Progress) ───────────────

/**
 * Save exam state (timer, question index) for crash recovery.
 */
export async function saveExamState(state: ExamState): Promise<void> {
  const db = await getDb();
  await db.put(EXAM_STATE_STORE, state);
}

/**
 * Get exam state for an attempt.
 */
export async function getExamState(attemptId: string): Promise<ExamState | undefined> {
  const db = await getDb();
  return db.get(EXAM_STATE_STORE, attemptId);
}

/**
 * Clear exam state after submission.
 */
export async function clearExamState(attemptId: string): Promise<void> {
  const db = await getDb();
  await db.delete(EXAM_STATE_STORE, attemptId);
}

// ── Offline Audit Logs ───────────────────────────────────────

/**
 * Save an audit log to IndexedDB (for offline storage).
 */
export async function saveAuditLog(log: OfflineAuditLog): Promise<void> {
  const db = await getDb();
  await db.put(AUDIT_LOGS_STORE, log);
}

/**
 * Get all pending audit logs for an attempt.
 */
export async function getPendingAuditLogs(attemptId: string): Promise<OfflineAuditLog[]> {
  const db = await getDb();
  const logs = await db.getAllFromIndex(AUDIT_LOGS_STORE, "by-attempt", attemptId);
  return logs.filter((log) => log.status === "pending");
}

/**
 * Get all audit logs for an attempt (pending + synced) for display/export including offline logs.
 */
export async function getAuditLogsByAttempt(attemptId: string): Promise<OfflineAuditLog[]> {
  const db = await getDb();
  return db.getAllFromIndex(AUDIT_LOGS_STORE, "by-attempt", attemptId);
}

/**
 * Get all pending audit logs (across all attempts).
 */
export async function getAllPendingAuditLogs(): Promise<OfflineAuditLog[]> {
  const db = await getDb();
  return db.getAllFromIndex(AUDIT_LOGS_STORE, "by-status", "pending");
}

/**
 * Mark audit logs as synced.
 */
export async function markAuditLogsSynced(logIds: string[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(AUDIT_LOGS_STORE, "readwrite");
  const store = tx.objectStore(AUDIT_LOGS_STORE);
  
  for (const id of logIds) {
    const log = await store.get(id);
    if (log) {
      await store.put({ ...log, status: "synced" });
    }
  }
  
  await tx.done;
}

/**
 * Clear all audit logs for an attempt.
 */
export async function clearAuditLogs(attemptId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(AUDIT_LOGS_STORE, "readwrite");
  const store = tx.objectStore(AUDIT_LOGS_STORE);
  const index = store.index("by-attempt");
  let cursor = await index.openCursor(attemptId);

  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }

  await tx.done;
}
