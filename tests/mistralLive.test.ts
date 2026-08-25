import { describe, it, expect } from "vitest";
import { LLMClient, fetchAvailableModels } from "@/lib/scenario/llmClient";
import { generateScenario } from "@/lib/scenario/generator";
import { processOralOutputAsync } from "@/lib/oral/processing";
import { buildFeedbackAsync } from "@/lib/feedback/builder";
import { DialogueTurn } from "@/lib/scenario/types";

const MISTRAL_KEY = "your_mistral_api_key_here";

describe("Live Mistral AI Integration Verification", () => {
  it("fetches available models from live Mistral API endpoint", async () => {
    const res = await fetchAvailableModels("mistral", MISTRAL_KEY);
    expect(res.source).toBe("live");
    expect(res.models.length).toBeGreaterThan(0);
    console.log("Live Mistral Models fetched:", res.models.map((m) => m.id));
    expect(res.models.some((m) => m.id.includes("mistral-small") || m.id.includes("mistral-large"))).toBe(true);
  });

  it("tests connection health against Mistral API", async () => {
    const client = new LLMClient({
      provider: "mistral",
      apiKey: MISTRAL_KEY,
      model: "mistral-small-latest",
    });

    const conn = await client.testConnection();
    console.log("Mistral Connection Test:", conn);
    expect(conn.ok).toBe(true);
    expect(conn.latencyMs).toBeGreaterThan(0);
  });

  it("dynamically generates a structured CEFR A2 German scenario with Mistral AI", async () => {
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

    console.log("Scenario Result Fallback Used:", result.fallbackUsed);
    console.log("Generated Scenario Premise:", result.scenario.scenario_premise);
    console.log("Generated Turns Count:", result.scenario.dialogue_turns.length);

    expect(result.fallbackUsed).toBe(false);
    expect(result.scenario.dialogue_turns.length).toBeGreaterThan(0);
    expect(result.scenario.dialogue_turns[0].text_de).toBeDefined();
    expect(result.scenario.dialogue_turns[0].text_l1).toBeDefined();
  }, 90000);

  it("analyzes German spoken input with Mistral grammar error detection", async () => {
    const mockTurn: DialogueTurn = {
      speaker: "USER",
      text_de: "Ich habe das Modell heute optimiert.",
      text_l1: "I optimized the model today.",
      annotated_parts: [
        { text: "Ich", grammatical_role: "SUBJ" },
        { text: "habe", grammatical_role: "VERB" },
        { text: "das Modell", grammatical_role: "AKK-OBJ" },
        { text: "heute", grammatical_role: "ADV" },
        { text: "optimiert", grammatical_role: "VERB-PART" },
      ],
    };

    // User made a word-order / participle error: "Ich habe optimiert das Modell"
    const userUtterance = "Ich habe optimiert das Modell.";

    const oralResult = await processOralOutputAsync(userUtterance, mockTurn, {
      provider: "mistral",
      apiKey: MISTRAL_KEY,
      model: "mistral-small-latest",
    });

    console.log("Mistral Oral Evaluation:", {
      is_llm_evaluated: oralResult.is_llm_evaluated,
      lexical_score: oralResult.lexical.score,
      grammar_errors: oralResult.grammar_errors,
    });

    expect(oralResult.is_llm_evaluated).toBe(true);
    expect(oralResult.grammar_errors.length).toBeGreaterThanOrEqual(1);
  }, 30000);

  it("generates natural conversational German recast with Mistral AI", async () => {
    const feedbackResult = await buildFeedbackAsync(
      {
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
      },
      "Ich habe das Modell optimiert.",
      {
        provider: "mistral",
        apiKey: MISTRAL_KEY,
        model: "mistral-small-latest",
      }
    );

    console.log("Mistral Conversational Recast:", feedbackResult.grammar_correction);
    expect(feedbackResult.grammar_correction).toBeDefined();
    expect(feedbackResult.grammar_correction.length).toBeGreaterThan(0);
    expect(feedbackResult.is_llm_recast).toBe(true);
  }, 30000);
});
