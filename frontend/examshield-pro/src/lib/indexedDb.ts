/**
 * IndexedDB Wrapper for ExamShield Offline Answer Persistence
 *
 * Uses the `idb` library for a promise-based API over IndexedDB.
 * The "answers" object store is the single source of truth —
 * React state is always hydrated from here on page load.
 */

import { openDB, type IDBPDatabase } from "idb";

// ── Schema ──────────────────────────────────────────────────
export interface StoredAnswer {
  /** Composite key: `${attemptId}_${questionId}` */
  id: string;
  attemptId: string;
  questionId: string;
  /** The student's answer text */
  answer: string;
  /** Unix timestamp of last edit */
  lastUpdated: number;
  /** False while offline, set to true after "sync" */
  synced: boolean;
}

// ── Constants ───────────────────────────────────────────────
const DB_NAME = "ExamShieldDB";
const DB_VERSION = 1;
const STORE_NAME = "answers";

// ── Singleton DB Instance ───────────────────────────────────
let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Create the "answers" object store with `id` as keyPath
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          // Index by attemptId so we can fetch all answers for one exam attempt
          store.createIndex("by-attempt", "attemptId");
          // Index by synced flag to quickly count pending answers
          store.createIndex("by-synced", "synced");
        }
      },
    });
  }
  return dbPromise;
}

// ── CRUD Operations ─────────────────────────────────────────

/**
 * Save or update a single answer.
 * Called on every keystroke — IndexedDB handles upsert via put().
 */
export async function saveAnswer(answer: StoredAnswer): Promise<void> {
  const db = await getDb();
  await db.put(STORE_NAME, answer);
}

/**
 * Retrieve all answers for a specific exam attempt.
 * Used to rehydrate React state on page load / refresh.
 */
export async function getAnswersByAttempt(
  attemptId: string
): Promise<StoredAnswer[]> {
  const db = await getDb();
  return db.getAllFromIndex(STORE_NAME, "by-attempt", attemptId);
}

/**
 * Count answers that have not been synced yet.
 * Drives the "X answers pending sync" counter.
 */
export async function getPendingSyncCount(
  attemptId: string
): Promise<number> {
  const answers = await getAnswersByAttempt(attemptId);
  return answers.filter((a) => !a.synced).length;
}

/**
 * Mark all answers for an attempt as synced.
 * Called when connection is restored (simulated in demo).
 */
export async function markAllSynced(attemptId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(STORE_NAME, "readwrite");
  const store = tx.objectStore(tx.objectStoreNames[0]);
  const index = store.index("by-attempt");
  let cursor = await index.openCursor(attemptId);

  while (cursor) {
    const record = { ...cursor.value, synced: true };
    await cursor.update(record);
    cursor = await cursor.continue();
  }

  await tx.done;
}

/**
 * Delete all answers for an attempt (reset demo).
 */
export async function clearAttemptAnswers(attemptId: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(STORE_NAME, "readwrite");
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
  return db.get(STORE_NAME, id);
}
