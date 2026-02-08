/**
 * Audit Log Sync Utility
 * Handles saving audit logs to IndexedDB when offline and syncing when online
 */

import { saveAuditLog, getAllPendingAuditLogs, markAuditLogsSynced, type OfflineAuditLog } from "./indexedDb";
import * as api from "./api";

/**
 * Save audit log to IndexedDB and attempt to sync to backend
 * If offline, it will be synced later when connection is restored
 */
export async function saveAndSyncAuditLog(
  accessToken: string | null,
  attemptId: string,
  eventType: string,
  eventData: Record<string, unknown>,
  clientTimestamp?: string
): Promise<void> {
  const logId = crypto.randomUUID();
  const timestamp = clientTimestamp || new Date().toISOString();
  
  const offlineLog: OfflineAuditLog = {
    id: logId,
    attemptId,
    eventType,
    eventData,
    clientTimestamp: new Date(timestamp).getTime(),
    status: "pending",
  };

  // Always save to IndexedDB first (offline-first)
  await saveAuditLog(offlineLog);

  // Try to sync to backend if online and we have a token
  if (accessToken && navigator.onLine) {
    try {
      await api.postAuditLog(accessToken, attemptId, {
        eventType,
        eventData,
        clientTimestamp: timestamp,
      });
      // Mark as synced if successful
      await markAuditLogsSynced([logId]);
    } catch (error) {
      // If sync fails, log stays as "pending" and will be retried later
      console.warn("Failed to sync audit log to backend:", error);
    }
  }
}

/**
 * Sync all pending audit logs to backend
 * Called when connection is restored
 */
export async function syncPendingAuditLogs(accessToken: string | null): Promise<void> {
  if (!accessToken || !navigator.onLine) return;

  const pendingLogs = await getAllPendingAuditLogs();
  if (pendingLogs.length === 0) return;

  const syncedIds: string[] = [];

  for (const log of pendingLogs) {
    try {
      await api.postAuditLog(accessToken, log.attemptId, {
        eventType: log.eventType,
        eventData: log.eventData,
        clientTimestamp: new Date(log.clientTimestamp).toISOString(),
      });
      syncedIds.push(log.id);
    } catch (error) {
      console.warn(`Failed to sync audit log ${log.id}:`, error);
      // Continue with other logs
    }
  }

  if (syncedIds.length > 0) {
    await markAuditLogsSynced(syncedIds);
  }
}
