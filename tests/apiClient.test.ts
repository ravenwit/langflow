import { describe, it, expect, vi, beforeEach } from "vitest";
import { apiClient } from "../src/lib/apiClient";
import { Scenario, ScaffoldingConfig, DialogueTurn } from "../src/lib/scenario/types";
import { SessionState } from "../src/lib/orchestrator/types";

const mockScenario: Scenario = {
  scenario_id: "test-scenario",
  generated_at: new Date().toISOString(),
  domain_tag: "test_domain",
  context_tag: "test_context",
  difficulty_level: "A1",
  target_grammar_concepts: ["concept-1"],
  target_vocabulary: ["word1"],
  scenario_premise: "Test premise",
  scenario_premise_l1: "Test premise in English",
  dialogue_turns: [
    {
      speaker: "AI_AGENT",
      text_de: "Hallo",
      text_l1: "Hello",
      word_card_set: [{ word_de: "Hallo", grammatical_role: "GREETING", correct_position: 0 }],
    },
  ],
  review_concepts_embedded: [],
};

const mockScaffolding: ScaffoldingConfig = {
  show_l1_translation: true,
  show_grammar_labels: true,
  word_cards_presorted: true,
  oral_prep_time_seconds: 30,
  codeswitching_invite_shown: true,
};

const mockSession: SessionState = {
  session_id: "session-123",
  user_id: "user-456",
  start_time: new Date(),
  current_turn_index: 0,
  cognitive_load_index: 0.4,
  modality_chain_state: "AUDITORY_VISUAL",
  code_switch_count: 0,
  anxiety_events: 0,
  replay_count: 0,
  skipped_turns: 0,
  new_items_introduced: 0,
  performance_log: [],
  new_items_introduced_this_session: 0,
};

describe("apiClient", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("orchestratorInit calls /api/orchestrator with INIT action", async () => {
    const mockResponse = {
      action: "INIT",
      session: mockSession,
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });

    const result = await apiClient.orchestratorInit({
      session_id: "session-123",
      user_id: "user-456",
    });

    expect(result.success).toBe(true);
    expect(result.data?.action).toBe("INIT");
    expect(globalThis.fetch).toHaveBeenCalledWith("/api/orchestrator", expect.objectContaining({
      method: "POST",
    }));
  });

  it("orchestratorAdvance calls /api/orchestrator with ADVANCE action", async () => {
    const mockResponse = {
      action: "ADVANCE",
      session: mockSession,
      load_index: 0.35,
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });

    const result = await apiClient.orchestratorAdvance({
      session: mockSession,
      scenario: mockScenario,
    });

    expect(result.success).toBe(true);
    expect(result.data?.load_index).toBe(0.35);
  });

  it("processDelivery calls /api/delivery", async () => {
    const mockResponse = {
      plan: { text_de: "Hallo", word_highlight_timings: [] },
      gate_result: { next_action: "PROCEED" },
      breakdown: null,
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResponse,
    });

    const result = await apiClient.processDelivery({
      turn: mockScenario.dialogue_turns[0],
      scaffolding_config: mockScaffolding,
    });

    expect(result.success).toBe(true);
    expect(result.data?.gate_result.next_action).toBe("PROCEED");
  });

  it("prepareOral and processOral call /api/oral", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ action: "PREPARE", preparation: { prep_time_seconds: 30 } }),
    });

    const prepResult = await apiClient.prepareOral({
      turn: mockScenario.dialogue_turns[0],
      scaffolding_config: mockScaffolding,
      month_phase: 1,
    });

    expect(prepResult.success).toBe(true);
    expect(prepResult.data?.action).toBe("PREPARE");

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ action: "PROCESS", processing: { lexical: { score: 0.9 } } }),
    });

    const procResult = await apiClient.processOral({
      turn: mockScenario.dialogue_turns[0],
      scaffolding_config: mockScaffolding,
      month_phase: 1,
      transcript: "Hallo",
    });

    expect(procResult.success).toBe(true);
    expect(procResult.data?.processing?.lexical.score).toBe(0.9);
  });

  it("handles HTTP failure cleanly with warning", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: "Internal Server Error",
      text: async () => "LLM Service Unavailable",
    });

    const result = await apiClient.generateScenario({
      interest_domains: [],
      daily_contexts: [],
      review_queue: [],
      all_vocabulary: [],
      cognitive_load_index: 0.3,
      month_phase: 1,
      new_items_introduced_this_session: 0,
      llm_provider: "gemini",
      llm_api_key: "invalid-key",
    });

    expect(result.success).toBe(false);
    expect(result.warning).toContain("⚠️ API Warning [500]");
    expect(result.warning).toContain("LLM Service Unavailable");
  });

  it("handles network connection error cleanly with warning", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Network disconnect"));

    const result = await apiClient.orchestratorClose({ session: mockSession });

    expect(result.success).toBe(false);
    expect(result.warning).toContain("⚠️ API Connection Failure");
    expect(result.warning).toContain("Network disconnect");
  });

  it("calculateMasteryScore calls /api/mastery", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ mastery_score: 0.85 }),
    });

    const res = await apiClient.calculateMasteryScore({
      exposure_count: 5,
      correct_production_count: 4,
      last_reviewed: new Date().toISOString(),
      error_log: [],
    });

    expect(res.success).toBe(true);
    expect(res.data?.mastery_score).toBe(0.85);
  });

  it("updateVocabularyMastery applies write-through cache", async () => {
    const res = await apiClient.updateVocabularyMastery({
      user_id: "user-123",
      id: "vocab-1",
      updates: { mastery_score: 0.8 },
    });

    expect(res.success).toBe(true);
    expect(res.data).toBeDefined();
  });

  it("syncOfflineMastery returns sync report and handles empty queue gracefully", async () => {
    const res = await apiClient.syncOfflineMastery("user-test-empty");
    expect(res.success).toBe(true);
    expect(res.data?.total_processed).toBe(0);
    expect(res.data?.data_preserved).toBe(true);
  });
});
