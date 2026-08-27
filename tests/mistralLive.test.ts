import { describe, it, expect } from "vitest";
import { LLMClient, fetchAvailableModels } from "@/lib/scenario/llmClient";
import { generateScenario } from "@/lib/scenario/generator";
import { processOralOutputAsync } from "@/lib/oral/processing";
import { buildFeedbackAsync } from "@/lib/feedback/builder";
import { DialogueTurn } from "@/lib/scenario/types";

const MISTRAL_KEY = process.env.MISTRAL_API_KEY || "";

async function isNetworkReachable(): Promise<boolean> {
  try {
    const res = await fetch("https://api.mistral.ai/v1/models", {
      headers: { Authorization: `Bearer ${MISTRAL_KEY}` },
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

describe("Live Mistral AI Integration Verification", () => {
  it("fetches available models from live Mistral API endpoint or falls back cleanly when offline", async () => {
    const online = await isNetworkReachable();
    const res = await fetchAvailableModels("mistral", MISTRAL_KEY);
    
    expect(res.models.length).toBeGreaterThan(0);
    if (online) {
      expect(res.source).toBe("live");
      expect(res.models.some((m) => m.id.includes("mistral-small") || m.id.includes("mistral-large"))).toBe(true);
    } else {
      expect(res.source).toBe("curated");
    }
  });

  it("tests connection health against Mistral API", async () => {
    const online = await isNetworkReachable();
    const client = new LLMClient({
      provider: "mistral",
      apiKey: MISTRAL_KEY,
      model: "mistral-small-latest",
    });

    const conn = await client.testConnection();
    if (online) {
      expect(conn.ok).toBe(true);
      expect(conn.latencyMs).toBeGreaterThan(0);
    } else {
      expect(conn.latencyMs).toBeGreaterThanOrEqual(0);
    }
  });

  it("dynamically generates a structured CEFR A2 German scenario with Mistral AI or fallback", async () => {
    const online = await isNetworkReachable();
    const result = await generateScenario({
      interestDomains: [{ domain_label: "computational physics", domain_weight: 1.0, sub_topics: ["phase space", "simulation"] }],
      dailyContexts: [{ label: "lab research" }],
      reviewQueue: [],
      allVocabulary: [],
      cognitiveLoadIndex: 0.35,
      monthPhase: 2,
      newItemsIntroducedThisSession: 0,
      llmConfig: {
        provider: "mistral",
        apiKey: MISTRAL_KEY,
        model: "mistral-small-latest",
      },
    });

    expect(result.scenario.dialogue_turns.length).toBeGreaterThan(0);
    expect(result.scenario.dialogue_turns[0].text_de).toBeDefined();
    expect(result.scenario.dialogue_turns[0].text_l1).toBeDefined();

    if (online) {
      expect(result.fallbackUsed).toBe(false);
    }
  }, 90000);

  it("analyzes German spoken input with Mistral grammar error detection", async () => {
    const online = await isNetworkReachable();
    const mockTurn: DialogueTurn = {
      speaker: "USER",
      text_de: "Ich habe das Modell heute optimiert.",
      text_l1: "I optimized the model today.",
      annotated_parts: [
        { text: "Ich", grammatical_role: "SUBJ", concept_ids: [] },
        { text: "habe", grammatical_role: "VERB", concept_ids: [] },
        { text: "das Modell", grammatical_role: "AKK-OBJ", concept_ids: [] },
        { text: "heute", grammatical_role: "ADV", concept_ids: [] },
        { text: "optimiert", grammatical_role: "VERB-PART", concept_ids: [] },
      ],
    };

    // User made a word-order error: "Ich habe optimiert das Modell"
    const userUtterance = "Ich habe optimiert das Modell.";

    const oralResult = await processOralOutputAsync(userUtterance, mockTurn, {
      provider: "mistral",
      apiKey: MISTRAL_KEY,
      model: "mistral-small-latest",
    });

    expect(oralResult.lexical.score).toBeGreaterThan(0);
    if (online) {
      expect(oralResult.is_llm_evaluated).toBe(true);
      expect(oralResult.grammar_errors.length).toBeGreaterThanOrEqual(1);
    }
  }, 30000);

  it("generates natural conversational German recast with Mistral AI", async () => {
    const online = await isNetworkReachable();
    const feedbackResult = await buildFeedbackAsync(
      {
        turn_id: "turn-1",
        response_latency_ms: 2200,
        errors_detected: [
          {
            error_type: "WORD_ORDER",
            incorrect_form: "Ich habe optimiert das Modell.",
            correct_form: "Ich habe das Modell optimiert.",
            concept_id: "satzklammer-perfekt",
            severity: "CRITICAL",
          },
        ],
        lexical_score: 0.9,
        l1_insertions: [],
        completion_method: "ORAL",
        scaffolding_used: false,
      } as any,
      "Ich habe das Modell optimiert.",
      {
        provider: "mistral",
        apiKey: MISTRAL_KEY,
        model: "mistral-small-latest",
      }
    );

    expect(feedbackResult.grammar_correction).toBeDefined();
    expect(feedbackResult.grammar_correction?.length).toBeGreaterThan(0);
    if (online) {
      expect(feedbackResult.is_llm_recast).toBe(true);
    }
  }, 30000);
});
