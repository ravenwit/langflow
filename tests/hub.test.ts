import { describe, it, expect } from "vitest";
import { computeRadarArea, calculateRetrievability, updateMasteryScore } from "@/lib/flashcards/scheduler";
import { DEFAULT_DACH_TOPIC_FALLBACKS } from "@/app/components/SettingsState";

describe("Phase 8: Learning Hub, Epistemic Radar & Topic Fallbacks", () => {
  it("calculates accurate polygon radar area for balanced 6-dimensional grammar profile", () => {
    // Balanced intermediate learner (all 0.70)
    const axes = [0.7, 0.7, 0.7, 0.7, 0.7, 0.7];
    const area = computeRadarArea(axes);

    // Expected: (sqrt(3)/4) * 6 * (0.7 * 0.7) = 1.5 * sqrt(3) * 0.49 ~= 1.2730
    expect(area).toBeCloseTo(1.273, 2);
    expect(area).toBeGreaterThan(0.0);
    expect(area).toBeLessThanOrEqual(2.5981);
  });

  it("calculates accurate polygon radar area for asymmetrical grammar profile", () => {
    // Advanced on V2/Perfekt (0.9), weak on Adjectives/Prepositions (0.4)
    const axes = [0.8, 0.9, 0.4, 0.4, 0.9, 0.6];
    const area = computeRadarArea(axes);

    expect(area).toBeGreaterThan(0.0);
    expect(area).toBeLessThan(2.5981);
  });

  it("verifies zero-friction fallback topic list contains all 5 curated DACH immersion topics", () => {
    expect(DEFAULT_DACH_TOPIC_FALLBACKS.length).toBe(5);
    expect(DEFAULT_DACH_TOPIC_FALLBACKS[0]).toContain("City Navigation");
    expect(DEFAULT_DACH_TOPIC_FALLBACKS[1]).toContain("Café");
    expect(DEFAULT_DACH_TOPIC_FALLBACKS[2]).toContain("University & Work");
    expect(DEFAULT_DACH_TOPIC_FALLBACKS[3]).toContain("Hiking in DACH");
    expect(DEFAULT_DACH_TOPIC_FALLBACKS[4]).toContain("Socializing");
  });

  it("verifies retrievability review trigger threshold R(t) < 0.85", () => {
    // An item with stability S = 5 days after t = 1 day: R(1) = exp(-1/5) = 0.8187 < 0.85 -> triggers review
    const r1 = calculateRetrievability(1, 5.0);
    expect(r1).toBeLessThan(0.85);

    // An item with stability S = 10 days after t = 1 day: R(1) = exp(-1/10) = 0.9048 >= 0.85 -> not due yet
    const r2 = calculateRetrievability(1, 10.0);
    expect(r2).toBeGreaterThanOrEqual(0.85);
  });

  it("updates continuous mastery score towards 1.0 with consecutive correct performances", () => {
    let score = 0.5;
    for (let i = 0; i < 4; i++) {
      score = updateMasteryScore(score, 1.0, 0.15);
    }
    // After 4 perfect turns: 0.5 + 4 * (0.15 * 0.5) = 0.5 + 0.30 = 0.80
    expect(score).toBe(0.8);
    expect(score).toBeGreaterThanOrEqual(0.8);
  });

  it("derives prioritized weaknesses sorted by lowest score (highest error rate)", async () => {
    const { DEFAULT_GRAMMAR_DIMENSIONS, derivePrioritizedWeaknesses } = await import("@/lib/flashcards/scheduler");
    const weaknesses = derivePrioritizedWeaknesses(DEFAULT_GRAMMAR_DIMENSIONS);
    
    expect(weaknesses.length).toBeGreaterThan(0);
    // Lowest score in defaults is adj_declension (0.54) -> error rate 0.46
    expect(weaknesses[0].id).toBe("adj_declension");
    expect(weaknesses[0].errorRate).toBe(0.46);
    expect(weaknesses[0].lastPracticed).toBe("High Priority");

    // Next lowest is wechselprep (0.62) -> error rate 0.38
    expect(weaknesses[1].id).toBe("wechselprep");
    expect(weaknesses[1].errorRate).toBe(0.38);
  });
});
