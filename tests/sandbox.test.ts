import { describe, it, expect } from "vitest";
import {
  PRECONFIGURED_SANDBOX_SCENARIOS,
  buildSandboxFallback,
  processSandboxTurnAsync,
  SANDBOX_SYSTEM_PROMPT,
} from "@/lib/sandbox/sandboxEngine";

describe("Phase 6: Conversation Sandbox (Open-Ended Speech Roleplay Simulator)", () => {
  it("includes all 4 required DACH roleplay scenario presets with CEFR metadata", () => {
    expect(PRECONFIGURED_SANDBOX_SCENARIOS.length).toBe(4);
    const ids = PRECONFIGURED_SANDBOX_SCENARIOS.map((s) => s.id);
    expect(ids).toContain("munich_tech_interview");
    expect(ids).toContain("zurich_coffee_bar");
    expect(ids).toContain("berlin_apartment_viewing");
    expect(ids).toContain("vienna_research_colleague");
  });

  it("verifies sandbox system prompt includes DACH persona rules and JSON schema", () => {
    expect(SANDBOX_SYSTEM_PROMPT).toContain("DACH");
    expect(SANDBOX_SYSTEM_PROMPT).toContain("JSON SCHEMA");
    expect(SANDBOX_SYSTEM_PROMPT).toContain("response_de");
    expect(SANDBOX_SYSTEM_PROMPT).toContain("recast_text");
  });

  it("generates authentic contextual roleplay fallback for Munich Tech Interview", () => {
    const preset = PRECONFIGURED_SANDBOX_SCENARIOS.find((s) => s.id === "munich_tech_interview")!;
    const res = buildSandboxFallback(preset, "Ich habe viel Erfahrung mit Python und Software-Architektur.");

    expect(res.response_de).toContain("Architektur");
    expect(res.response_l1).toBeDefined();
    expect(res.recast_text).toBeDefined();
  });

  it("generates authentic Swiss-German contextual roleplay fallback for Zürich Coffee Bar", () => {
    const preset = PRECONFIGURED_SANDBOX_SCENARIOS.find((s) => s.id === "zurich_coffee_bar")!;
    const res = buildSandboxFallback(preset, "Ich hätte gerne eine Schale und ein Gipfeli.");

    expect(res.response_de).toContain("Schale");
    expect(res.response_de).toContain("Buttergipfeli");
  });

  it("processes a full sandbox turn asynchronously and computes lexical match", async () => {
    const preset = PRECONFIGURED_SANDBOX_SCENARIOS[0];
    const turnResult = await processSandboxTurnAsync(
      preset,
      "Guten Tag, vielen Dank für die Einladung."
    );

    expect(turnResult.response_de).toBeDefined();
    expect(turnResult.response_de.length).toBeGreaterThan(0);
    expect(turnResult.lexical_score).toBeGreaterThanOrEqual(0.0);
    expect(turnResult.lexical_score).toBeLessThanOrEqual(1.0);
  });
});
