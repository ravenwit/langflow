import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import {
  enqueueMasteryMutation,
  getPendingMasteryMutations,
  removeMasteryMutation,
  clearOfflineMasteryQueue,
  getOfflineQueueSize,
  syncPendingMasteryMutations,
  writeThroughVocabularyUpdate,
  writeThroughVocabularyInsert,
  writeThroughGrammarUpdate,
  setupAutoSyncOnOnline,
  MasteryMutation,
} from "../src/lib/mastery/offlineCache";
import * as repo from "../src/lib/mastery/repository";

describe("Offline Mastery Cache & Write-Through Engine", () => {
  beforeEach(async () => {
    await clearOfflineMasteryQueue();
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    await clearOfflineMasteryQueue();
  });

  it("enqueues and retrieves mutations in chronological order", async () => {
    const mut1 = await enqueueMasteryMutation({
      user_id: "user-alpha",
      mutation_type: "VOCABULARY_UPDATE",
      entity_id: "vocab-1",
      payload: { id: "vocab-1", updates: { mastery_score: 0.75 } },
    });

    const mut2 = await enqueueMasteryMutation({
      user_id: "user-alpha",
      mutation_type: "GRAMMAR_UPDATE",
      entity_id: "concept-2",
      payload: { concept_id: "concept-2", updates: { mastery_score: 0.85 } },
    });

    const pending = await getPendingMasteryMutations("user-alpha");
    expect(pending).toHaveLength(2);
    expect(pending[0].id).toBe(mut1.id);
    expect(pending[1].id).toBe(mut2.id);
    expect(pending[0].status).toBe("PENDING");
  });

  it("enforces multi-tenant isolation in pending queue", async () => {
    await enqueueMasteryMutation({
      user_id: "user-tenant-1",
      mutation_type: "VOCABULARY_UPDATE",
      entity_id: "vocab-1",
      payload: { id: "vocab-1", updates: { mastery_score: 0.9 } },
    });

    await enqueueMasteryMutation({
      user_id: "user-tenant-2",
      mutation_type: "VOCABULARY_UPDATE",
      entity_id: "vocab-2",
      payload: { id: "vocab-2", updates: { mastery_score: 0.4 } },
    });

    const user1Items = await getPendingMasteryMutations("user-tenant-1");
    const user2Items = await getPendingMasteryMutations("user-tenant-2");
    const allItems = await getPendingMasteryMutations();

    expect(user1Items).toHaveLength(1);
    expect(user1Items[0].user_id).toBe("user-tenant-1");

    expect(user2Items).toHaveLength(1);
    expect(user2Items[0].user_id).toBe("user-tenant-2");

    expect(allItems).toHaveLength(2);
  });

  it("removes mutation upon successful completion", async () => {
    const mut = await enqueueMasteryMutation({
      user_id: "user-alpha",
      mutation_type: "VOCABULARY_UPDATE",
      entity_id: "vocab-1",
      payload: { id: "vocab-1", updates: {} },
    });

    expect(await getOfflineQueueSize("user-alpha")).toBe(1);

    await removeMasteryMutation(mut.id);
    expect(await getOfflineQueueSize("user-alpha")).toBe(0);
  });

  it("writeThroughVocabularyUpdate writes directly if online", async () => {
    vi.spyOn(repo, "updateVocabularyItem").mockResolvedValueOnce();

    const res = await writeThroughVocabularyUpdate("user-alpha", "vocab-1", {
      mastery_score: 0.95,
      correct_production_count: 5,
    });

    expect(res.success).toBe(true);
    expect(res.queued_offline).toBe(false);
    expect(repo.updateVocabularyItem).toHaveBeenCalledWith("vocab-1", {
      mastery_score: 0.95,
      correct_production_count: 5,
    });
    expect(await getOfflineQueueSize("user-alpha")).toBe(0);
  });

  it("writeThroughVocabularyUpdate falls back to offline queue on failure (Section 17)", async () => {
    vi.spyOn(repo, "updateVocabularyItem").mockRejectedValueOnce(new Error("Supabase network failure"));

    const res = await writeThroughVocabularyUpdate("user-alpha", "vocab-offline-1", {
      mastery_score: 0.82,
    });

    expect(res.success).toBe(true);
    expect(res.queued_offline).toBe(true);
    expect(res.warning).toContain("queued locally");
    expect(await getOfflineQueueSize("user-alpha")).toBe(1);

    const pending = await getPendingMasteryMutations("user-alpha");
    expect(pending[0].entity_id).toBe("vocab-offline-1");
    expect(pending[0].mutation_type).toBe("VOCABULARY_UPDATE");
  });

  it("writeThroughVocabularyInsert queues temporary item when offline", async () => {
    vi.spyOn(repo, "insertVocabularyItem").mockRejectedValueOnce(new Error("Database connection unreachable"));

    const res = await writeThroughVocabularyInsert("user-alpha", {
      lemma_de: "Gedächtnis",
      translations_l1: ["memory"],
      word_class: "NOUN",
      morph_data: { gender: "DAS" },
      domain_tags: ["cognition"],
      cefr_level: "B1",
      mastery_score: 0.5,
      exposure_count: 1,
      correct_production_count: 1,
      error_log: [],
    });

    expect(res.success).toBe(true);
    expect(res.queued_offline).toBe(true);
    expect(res.data?.id).toContain("temp_vocab_");
    expect(res.data?.lemma_de).toBe("Gedächtnis");

    const pending = await getPendingMasteryMutations("user-alpha");
    expect(pending).toHaveLength(1);
    expect(pending[0].mutation_type).toBe("VOCABULARY_INSERT");
  });

  it("writeThroughGrammarUpdate queues when offline", async () => {
    vi.spyOn(repo, "updateGrammarConcept").mockRejectedValueOnce(new Error("Network timeout"));

    const res = await writeThroughGrammarUpdate("user-alpha", "concept-akkusativ", {
      mastery_score: 0.88,
    });

    expect(res.success).toBe(true);
    expect(res.queued_offline).toBe(true);

    const pending = await getPendingMasteryMutations("user-alpha");
    expect(pending).toHaveLength(1);
    expect(pending[0].entity_id).toBe("concept-akkusativ");
  });

  it("syncPendingMasteryMutations transactionally applies queued mutations and updates counts", async () => {
    await enqueueMasteryMutation({
      user_id: "user-alpha",
      mutation_type: "VOCABULARY_UPDATE",
      entity_id: "vocab-1",
      payload: { id: "vocab-1", updates: { mastery_score: 0.9 } },
    });

    await enqueueMasteryMutation({
      user_id: "user-alpha",
      mutation_type: "VOCABULARY_UPDATE",
      entity_id: "vocab-2",
      payload: { id: "vocab-2", updates: { mastery_score: 0.4 } },
    });

    const appliedIds: string[] = [];
    const report = await syncPendingMasteryMutations({
      userId: "user-alpha",
      customApplier: async (mut: MasteryMutation) => {
        appliedIds.push(mut.id);
      },
    });

    expect(report.total_processed).toBe(2);
    expect(report.synced_count).toBe(2);
    expect(report.failed_count).toBe(0);
    expect(report.remaining_pending).toBe(0);
    expect(report.data_preserved).toBe(true);
    expect(appliedIds).toHaveLength(2);
    expect(await getOfflineQueueSize("user-alpha")).toBe(0);
  });

  it("syncPendingMasteryMutations preserves failed items with incremented retry count (Section 17)", async () => {
    const mut = await enqueueMasteryMutation({
      user_id: "user-alpha",
      mutation_type: "VOCABULARY_UPDATE",
      entity_id: "vocab-faulty",
      payload: { id: "vocab-faulty", updates: {} },
    });

    const report = await syncPendingMasteryMutations({
      userId: "user-alpha",
      customApplier: async () => {
        throw new Error("Temporary DB Lock Failure");
      },
    });

    expect(report.total_processed).toBe(1);
    expect(report.synced_count).toBe(0);
    expect(report.failed_count).toBe(1);
    expect(report.remaining_pending).toBe(1);
    expect(report.data_preserved).toBe(true);
    expect(report.errors[0].error).toContain("Temporary DB Lock Failure");

    const pending = await getPendingMasteryMutations("user-alpha");
    expect(pending).toHaveLength(1);
    expect(pending[0].status).toBe("FAILED");
    expect(pending[0].retry_count).toBe(1);
    expect(pending[0].last_error).toContain("Temporary DB Lock Failure");
  });

  it("setupAutoSyncOnOnline registers and drains queue upon online event", async () => {
    let syncedInvoked = false;

    await enqueueMasteryMutation({
      user_id: "user-online-test",
      mutation_type: "VOCABULARY_UPDATE",
      entity_id: "vocab-1",
      payload: { id: "vocab-1", updates: {} },
    });

    vi.spyOn(repo, "updateVocabularyItem").mockResolvedValue();

    const emitter = new EventTarget();
    const cleanup = setupAutoSyncOnOnline(
      "user-online-test",
      (report) => {
        syncedInvoked = true;
      },
      emitter
    );

    emitter.dispatchEvent(new Event("online"));

    // Allow promise resolution
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(syncedInvoked).toBe(true);
    cleanup();
  });
});
