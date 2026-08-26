import { describe, it, expect } from "vitest";
import {
  buildTutorFallback,
  askTutorAsync,
  TUTOR_SYSTEM_PROMPT,
} from "@/lib/tutor/tutorClient";

describe("Phase 5: AI German Grammar & Lexicon Tutor with Entity Auto-Extraction", () => {
  it("verifies system prompt contains mandatory linguistic rules and JSON schema", () => {
    expect(TUTOR_SYSTEM_PROMPT).toContain("LangFlow German Grammar & Lexicon AI Tutor");
    expect(TUTOR_SYSTEM_PROMPT).toContain("JSON SCHEMA");
    expect(TUTOR_SYSTEM_PROMPT).toContain("extracted_vocabulary");
    expect(TUTOR_SYSTEM_PROMPT).toContain("extracted_grammar");
  });

  it("returns authentic pedagogical explanation and extracts entities for 'kennen vs wissen'", async () => {
    const res = await askTutorAsync("What is the difference between kennen and wissen?");

    expect(res.reply).toContain("kennen");
    expect(res.reply).toContain("wissen");
    expect(res.reply).toContain("Akkusativ");

    expect(res.extracted_vocabulary.length).toBeGreaterThanOrEqual(2);
    const lemmas = res.extracted_vocabulary.map((v) => v.lemma_de);
    expect(lemmas).toContain("kennen");
    expect(lemmas).toContain("wissen");

    expect(res.extracted_grammar.length).toBeGreaterThanOrEqual(1);
    expect(res.extracted_grammar[0].concept_id).toContain("kennen");
  });

  it("returns authentic pedagogical explanation and extracts entities for 'Wechselpräpositionen'", async () => {
    const res = await askTutorAsync("How do Wechselpräpositionen work in German?");

    expect(res.reply).toContain("Wechselpräpositionen");
    expect(res.reply).toContain("Wohin");
    expect(res.reply).toContain("Akkusativ");
    expect(res.reply).toContain("Dativ");

    expect(res.extracted_vocabulary.length).toBeGreaterThanOrEqual(2);
    const lemmas = res.extracted_vocabulary.map((v) => v.lemma_de);
    expect(lemmas).toContain("legen");
    expect(lemmas).toContain("liegen");

    expect(res.extracted_grammar.length).toBeGreaterThanOrEqual(1);
    expect(res.extracted_grammar[0].concept_id).toContain("wechselpraepositionen");
  });

  it("handles general syntactic queries with Satzklammer linguistic breakdown", async () => {
    const res = await askTutorAsync("How does German sentence structure work in general?");

    expect(res.reply).toContain("Verb-Second");
    expect(res.reply).toContain("Satzklammer");
    expect(res.extracted_grammar.length).toBeGreaterThanOrEqual(1);
    expect(res.extracted_grammar[0].concept_id).toContain("satzklammer");
  });
});
