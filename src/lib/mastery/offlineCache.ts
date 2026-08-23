import { VocabularyItem, GrammarConcept, SessionState } from "./types";
import {
  updateVocabularyItem,
  insertVocabularyItem,
  updateGrammarConcept,
  updateSession,
} from "./repository";
import { handleError } from "@/lib/errors/registry";

export type MasteryMutationType =
  | "VOCABULARY_UPDATE"
  | "VOCABULARY_INSERT"
  | "GRAMMAR_UPDATE"
  | "GRAMMAR_INSERT"
  | "SESSION_UPDATE"
  | "PROGRESSION_LOG";

export type MutationStatus = "PENDING" | "SYNCING" | "FAILED" | "APPLIED";

export interface MasteryMutation<T = unknown> {
  id: string;
  user_id: string;
  mutation_type: MasteryMutationType;
  entity_id?: string;
  payload: T;
  created_at: string;
  status: MutationStatus;
  retry_count: number;
  last_error?: string;
  last_attempt_at?: string;
}

export interface SyncReport {
  total_processed: number;
  synced_count: number;
  failed_count: number;
  remaining_pending: number;
  errors: Array<{ mutation_id: string; error: string }>;
  timestamp: string;
  data_preserved: boolean;
}

export interface WriteThroughResult<T> {
  success: boolean;
  data?: T;
  queued_offline: boolean;
  warning?: string;
  mutation_id?: string;
}

const DB_NAME = "LanFlowMasteryDB";
const DB_VERSION = 1;
const STORE_NAME = "mastery_mutations";
const LOCAL_STORAGE_KEY = "lanflow_mastery_offline_queue";

// In-memory fallback for non-browser / SSR environments
let memoryQueue: MasteryMutation[] = [];

/**
 * Generates a unique, collision-resistant mutation identifier.
 */
function generateMutationId(): string {
  const timestamp = Date.now();
  const randomPart = Math.random().toString(36).substring(2, 10);
  return `mut_${timestamp}_${randomPart}`;
}

/**
 * Opens or initializes the IndexedDB database instance if supported.
 */
function openIndexedDB(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !window.indexedDB) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("user_id", "user_id", { unique: false });
          store.createIndex("created_at", "created_at", { unique: false });
          store.createIndex("status", "status", { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        console.warn("IndexedDB access error, falling back to localStorage.");
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });
}

/**
 * Reads all mutations from secondary localStorage or memory queue.
 */
function readLocalStorageQueue(): MasteryMutation[] {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw) as MasteryMutation[];
      }
    } catch {
      // Fall through to memory queue on storage access denial
    }
  }
  return [...memoryQueue];
}

/**
 * Writes mutations to secondary localStorage or memory queue.
 */
function writeLocalStorageQueue(queue: MasteryMutation[]): void {
  memoryQueue = [...queue];
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(queue));
    } catch (e) {
      console.warn("Failed to persist to localStorage, retained in memory queue:", e);
    }
  }
}

/**
 * Enqueues a pending mastery mutation into persistent client storage.
 */
export async function enqueueMasteryMutation<T = unknown>(
  mutation: Omit<MasteryMutation<T>, "id" | "created_at" | "status" | "retry_count"> & {
    id?: string;
  }
): Promise<MasteryMutation<T>> {
  const fullMutation: MasteryMutation<T> = {
    id: mutation.id || generateMutationId(),
    user_id: mutation.user_id,
    mutation_type: mutation.mutation_type,
    entity_id: mutation.entity_id,
    payload: mutation.payload,
    created_at: new Date().toISOString(),
    status: "PENDING",
    retry_count: 0,
  };

  const db = await openIndexedDB();
  if (db) {
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(fullMutation);

        req.onsuccess = () => {
          // Mirror in localStorage for maximum resilience
          const current = readLocalStorageQueue().filter((m) => m.id !== fullMutation.id);
          writeLocalStorageQueue([...current, fullMutation as MasteryMutation]);
          resolve(fullMutation);
        };
        req.onerror = () => {
          // Fallback on transaction error
          const current = readLocalStorageQueue().filter((m) => m.id !== fullMutation.id);
          writeLocalStorageQueue([...current, fullMutation as MasteryMutation]);
          resolve(fullMutation);
        };
      } catch (err) {
        const current = readLocalStorageQueue().filter((m) => m.id !== fullMutation.id);
        writeLocalStorageQueue([...current, fullMutation as MasteryMutation]);
        resolve(fullMutation);
      }
    });
  }

  // Fallback to localStorage / in-memory
  const current = readLocalStorageQueue().filter((m) => m.id !== fullMutation.id);
  writeLocalStorageQueue([...current, fullMutation as MasteryMutation]);
  return fullMutation;
}

/**
 * Retrieves all pending mutations, optionally filtered by user_id.
 */
export async function getPendingMasteryMutations(userId?: string): Promise<MasteryMutation[]> {
  const db = await openIndexedDB();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();

        req.onsuccess = () => {
          let items = (req.result || []) as MasteryMutation[];
          if (userId) {
            items = items.filter((item) => item.user_id === userId);
          }
          // Sort chronologically (FIFO causal order)
          items.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
          resolve(items);
        };
        req.onerror = () => {
          const items = readLocalStorageQueue().filter((item) => !userId || item.user_id === userId);
          items.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
          resolve(items);
        };
      } catch {
        const items = readLocalStorageQueue().filter((item) => !userId || item.user_id === userId);
        items.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        resolve(items);
      }
    });
  }

  const items = readLocalStorageQueue().filter((item) => !userId || item.user_id === userId);
  items.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  return items;
}

/**
 * Removes a mutation from persistent storage after successful synchronization.
 */
export async function removeMasteryMutation(id: string): Promise<boolean> {
  const db = await openIndexedDB();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(id);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  const current = readLocalStorageQueue().filter((m) => m.id !== id);
  writeLocalStorageQueue(current);
  return true;
}

/**
 * Updates a mutation's status and retry metadata in the queue.
 */
export async function updateMasteryMutation(mutation: MasteryMutation): Promise<void> {
  const db = await openIndexedDB();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(mutation);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  const current = readLocalStorageQueue().map((m) => (m.id === mutation.id ? mutation : m));
  writeLocalStorageQueue(current);
}

/**
 * Clears the offline mastery queue.
 */
export async function clearOfflineMasteryQueue(userId?: string): Promise<void> {
  if (!userId) {
    const db = await openIndexedDB();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, "readwrite");
          const store = tx.objectStore(STORE_NAME);
          const req = store.clear();
          req.onsuccess = () => resolve();
          req.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
    writeLocalStorageQueue([]);
    return;
  }

  const pending = await getPendingMasteryMutations();
  const toKeep = pending.filter((m) => m.user_id !== userId);
  const toDelete = pending.filter((m) => m.user_id === userId);

  for (const item of toDelete) {
    await removeMasteryMutation(item.id);
  }
  writeLocalStorageQueue(toKeep);
}

/**
 * Gets the total number of pending offline mutations.
 */
export async function getOfflineQueueSize(userId?: string): Promise<number> {
  const items = await getPendingMasteryMutations(userId);
  return items.length;
}

/**
 * Applies an individual mutation against the Supabase repository / backend.
 */
async function applyMutationDirect(mutation: MasteryMutation): Promise<void> {
  switch (mutation.mutation_type) {
    case "VOCABULARY_UPDATE": {
      const payload = mutation.payload as { id: string; updates: Partial<VocabularyItem> };
      const targetId = payload?.id || mutation.entity_id;
      if (!targetId) throw new Error("Missing vocabulary item ID for update");
      await updateVocabularyItem(targetId, payload.updates || {});
      break;
    }
    case "VOCABULARY_INSERT": {
      const payload = mutation.payload as Omit<VocabularyItem, "id" | "created_at" | "updated_at">;
      await insertVocabularyItem({
        ...payload,
        user_id: mutation.user_id,
      });
      break;
    }
    case "GRAMMAR_UPDATE": {
      const payload = mutation.payload as { concept_id: string; updates: Partial<GrammarConcept> };
      const conceptId = payload?.concept_id || mutation.entity_id;
      if (!conceptId) throw new Error("Missing grammar concept ID for update");
      await updateGrammarConcept(conceptId, payload.updates || {});
      break;
    }
    case "SESSION_UPDATE": {
      const payload = mutation.payload as Partial<SessionState> & { session_id: string };
      if (!payload?.session_id) throw new Error("Missing session ID for session update");
      await updateSession(payload);
      break;
    }
    default:
      console.warn(`Unknown mutation type: ${mutation.mutation_type}`);
  }
}

/**
 * Synchronizes all pending mastery mutations to the database.
 * Invoked on online reconnection, session open, or session close (Section 17).
 */
export async function syncPendingMasteryMutations(params?: {
  userId?: string;
  customApplier?: (mutation: MasteryMutation) => Promise<void>;
}): Promise<SyncReport> {
  const pending = await getPendingMasteryMutations(params?.userId);
  let syncedCount = 0;
  let failedCount = 0;
  const errors: Array<{ mutation_id: string; error: string }> = [];

  const applier = params?.customApplier || applyMutationDirect;

  for (const mutation of pending) {
    try {
      mutation.status = "SYNCING";
      mutation.last_attempt_at = new Date().toISOString();
      await updateMasteryMutation(mutation);

      await applier(mutation);

      // Successfully synced — remove from offline queue
      await removeMasteryMutation(mutation.id);
      syncedCount++;
    } catch (err: unknown) {
      failedCount++;
      const errorMessage = err instanceof Error ? err.message : String(err);
      errors.push({ mutation_id: mutation.id, error: errorMessage });

      // Apply Section 17 fallback logic: preserve data, increment retry count
      mutation.status = "FAILED";
      mutation.retry_count = (mutation.retry_count || 0) + 1;
      mutation.last_error = errorMessage;
      await updateMasteryMutation(mutation);

      handleError("MASTERY_DB_WRITE_FAILURE", {
        mutation_id: mutation.id,
        user_id: mutation.user_id,
        error: errorMessage,
      });
    }
  }

  const remaining = await getOfflineQueueSize(params?.userId);

  return {
    total_processed: pending.length,
    synced_count: syncedCount,
    failed_count: failedCount,
    remaining_pending: remaining,
    errors,
    timestamp: new Date().toISOString(),
    data_preserved: true,
  };
}

/**
 * Write-Through Pattern: Updates vocabulary item with immediate offline queue fallback.
 */
export async function writeThroughVocabularyUpdate(
  userId: string,
  id: string,
  updates: Partial<VocabularyItem>
): Promise<WriteThroughResult<void>> {
  try {
    // Attempt direct database write
    await updateVocabularyItem(id, updates);
    return { success: true, queued_offline: false };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.warn(`Write-through Supabase update failed (${errorMsg}), queuing offline.`);

    // Section 17 fallback: Queue locally
    const mutation = await enqueueMasteryMutation({
      user_id: userId,
      mutation_type: "VOCABULARY_UPDATE",
      entity_id: id,
      payload: { id, updates },
    });

    handleError("MASTERY_DB_WRITE_FAILURE", { userId, id, error: errorMsg });

    return {
      success: true,
      queued_offline: true,
      mutation_id: mutation.id,
      warning: "Database write unavailable; change queued locally and will sync when online.",
    };
  }
}

/**
 * Write-Through Pattern: Inserts vocabulary item with immediate offline queue fallback.
 */
export async function writeThroughVocabularyInsert(
  userId: string,
  item: Omit<VocabularyItem, "id" | "created_at" | "updated_at">
): Promise<WriteThroughResult<VocabularyItem>> {
  try {
    const result = await insertVocabularyItem({
      ...item,
      user_id: userId,
    });
    return { success: true, data: result, queued_offline: false };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.warn(`Write-through Supabase insert failed (${errorMsg}), queuing offline.`);

    const tempId = `temp_vocab_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const syntheticItem: VocabularyItem = {
      ...item,
      id: tempId,
      user_id: userId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const mutation = await enqueueMasteryMutation({
      user_id: userId,
      mutation_type: "VOCABULARY_INSERT",
      entity_id: tempId,
      payload: syntheticItem,
    });

    handleError("MASTERY_DB_WRITE_FAILURE", { userId, tempId, error: errorMsg });

    return {
      success: true,
      data: syntheticItem,
      queued_offline: true,
      mutation_id: mutation.id,
      warning: "Database write unavailable; item queued locally and will sync when online.",
    };
  }
}

/**
 * Write-Through Pattern: Updates grammar concept with immediate offline queue fallback.
 */
export async function writeThroughGrammarUpdate(
  userId: string,
  conceptId: string,
  updates: Partial<GrammarConcept>
): Promise<WriteThroughResult<void>> {
  try {
    await updateGrammarConcept(conceptId, updates);
    return { success: true, queued_offline: false };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.warn(`Write-through Supabase grammar update failed (${errorMsg}), queuing offline.`);

    const mutation = await enqueueMasteryMutation({
      user_id: userId,
      mutation_type: "GRAMMAR_UPDATE",
      entity_id: conceptId,
      payload: { concept_id: conceptId, updates },
    });

    handleError("MASTERY_DB_WRITE_FAILURE", { userId, conceptId, error: errorMsg });

    return {
      success: true,
      queued_offline: true,
      mutation_id: mutation.id,
      warning: "Database write unavailable; grammar update queued locally and will sync when online.",
    };
  }
}

/**
 * Sets up an event listener on window 'online' to trigger automated synchronization.
 * Returns a teardown unlistener function.
 */
export function setupAutoSyncOnOnline(
  userId?: string,
  onSyncComplete?: (report: SyncReport) => void,
  targetOverride?: EventTarget
): () => void {
  const target: EventTarget | null =
    targetOverride ??
    (typeof window !== "undefined"
      ? window
      : typeof globalThis !== "undefined" && typeof (globalThis as any).addEventListener === "function"
      ? (globalThis as unknown as EventTarget)
      : null);

  if (!target) {
    return () => {};
  }

  const handler = async () => {
    console.info("🌐 Network connection restored. Draining offline mastery queue...");
    try {
      const report = await syncPendingMasteryMutations({ userId });
      if (report.total_processed > 0) {
        console.info(
          `✅ Offline sync completed: ${report.synced_count}/${report.total_processed} mutations persisted.`
        );
      }
      if (onSyncComplete) {
        onSyncComplete(report);
      }
    } catch (e) {
      console.warn("Auto-sync attempt encountered an error:", e);
    }
  };

  target.addEventListener("online", handler as EventListener);

  return () => {
    target.removeEventListener("online", handler as EventListener);
  };
}
