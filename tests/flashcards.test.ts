import { describe, it, expect } from "vitest";
import {
  calculateRetrievability,
  computeNextReview,
  updateMasteryScore,
  computeRadarArea,
  computeCognitiveLoadIndex,
} from "@/lib/flashcards/scheduler";

describe("Phase 1: Spaced Repetition & Mathematical Sanity Invariants", () => {
  describe("Ebbinghaus / FSRS Forgetting Curve Retrievability: R(t) = exp(-t/S)", () => {
    it("returns 1.0 when elapsed time is 0", () => {
      expect(calculateRetrievability(0, 5.0)).toBe(1.0);
      expect(calculateRetrievability(-2, 5.0)).toBe(1.0);
    });

    it("decays smoothly over time and stays in (0, 1]", () => {
      const r1 = calculateRetrievability(1, 5.0);
      const r5 = calculateRetrievability(5, 5.0);
      const r10 = calculateRetrievability(10, 5.0);

      expect(r1).toBeGreaterThan(r5);
      expect(r5).toBeGreaterThan(r10);
      expect(r5).toBeCloseTo(Math.exp(-1), 2); // ~0.3679
      expect(r10).toBeGreaterThan(0.0);
      expect(r1).toBeLessThanOrEqual(1.0);
    });

    it("guarantees mathematical sanity with invalid or extreme inputs", () => {
      expect(calculateRetrievability(NaN, NaN)).toBe(1.0);
      expect(calculateRetrievability(1000, 0)).toBeGreaterThan(0.0);
      expect(calculateRetrievability(1000, -10)).toBeGreaterThan(0.0);
    });
  });

  describe("Modified FSRS / SM-2 Spaced Repetition Progression", () => {
    it("handles Grade 1 (Again) with interval reset and stability halving", () => {
      const res = computeNextReview({
        grade: 1,
        currentStability: 6.0,
        currentEaseFactor: 2.5,
        currentIntervalDays: 10,
        totalReviews: 3,
        consecutiveCorrect: 3,
      });

      expect(res.nextIntervalDays).toBe(1);
      expect(res.nextStability).toBe(3.0); // halved
      expect(res.consecutiveCorrect).toBe(0);
      expect(res.totalReviews).toBe(4);
      expect(res.nextEaseFactor).toBeGreaterThanOrEqual(1.3);
      expect(res.retrievability).toBe(1.0);
    });

    it("handles Grade 2 (Hard) with 1.2x interval scaling and slight EF penalty", () => {
      const res = computeNextReview({
        grade: 2,
        currentStability: 5.0,
        currentEaseFactor: 2.5,
        currentIntervalDays: 5,
        totalReviews: 2,
        consecutiveCorrect: 2,
      });

      expect(res.nextIntervalDays).toBe(6); // round(5 * 1.2) = 6
      expect(res.nextStability).toBe(4.5); // 5.0 * 0.9 = 4.5
      expect(res.consecutiveCorrect).toBe(3);
      expect(res.nextEaseFactor).toBeLessThan(2.5);
      expect(res.nextEaseFactor).toBeGreaterThanOrEqual(1.3);
    });

    it("handles Grade 3 (Good) with standard EF progression", () => {
      const res = computeNextReview({
        grade: 3,
        currentStability: 5.0,
        currentEaseFactor: 2.5,
        currentIntervalDays: 4,
        totalReviews: 1,
        consecutiveCorrect: 1,
      });

      expect(res.nextIntervalDays).toBe(10); // round(4 * 2.5) = 10
      expect(res.nextStability).toBeGreaterThan(5.0);
      expect(res.consecutiveCorrect).toBe(2);
      expect(res.nextEaseFactor).toBe(2.5);
    });

    it("handles Grade 4 (Easy) with bonus multiplier and stability boost", () => {
      const res = computeNextReview({
        grade: 4,
        currentStability: 5.0,
        currentEaseFactor: 2.5,
        currentIntervalDays: 4,
        totalReviews: 2,
        consecutiveCorrect: 2,
      });

      expect(res.nextIntervalDays).toBe(14); // round(4 * 2.6 * 1.3) = 14
      expect(res.nextStability).toBeGreaterThan(9.0);
      expect(res.consecutiveCorrect).toBe(3);
      expect(res.nextEaseFactor).toBe(2.6);
    });

    it("maintains lower bound EF >= 1.3 under repeated failures", () => {
      let ef = 1.4;
      for (let i = 0; i < 5; i++) {
        const res = computeNextReview({
          grade: 1,
          currentStability: 2.0,
          currentEaseFactor: ef,
          currentIntervalDays: 1,
          totalReviews: i,
          consecutiveCorrect: 0,
        });
        ef = res.nextEaseFactor;
        expect(ef).toBeGreaterThanOrEqual(1.3);
      }
    });
  });

  describe("Continuous Mastery Score Update (M)", () => {
    it("increases mastery on high turn scores (>0.5)", () => {
      const m1 = updateMasteryScore(0.5, 1.0, 0.15);
      expect(m1).toBe(0.575);
      const m2 = updateMasteryScore(m1, 1.0, 0.15);
      expect(m2).toBe(0.65);
    });

    it("decreases mastery on low turn scores (<0.5)", () => {
      const m1 = updateMasteryScore(0.5, 0.0, 0.15);
      expect(m1).toBe(0.425);
    });

    it("strictly clamps scores within [0.0, 1.0]", () => {
      expect(updateMasteryScore(0.95, 1.0, 0.15)).toBe(1.0);
      expect(updateMasteryScore(0.05, 0.0, 0.15)).toBe(0.0);
    });
  });

  describe("Grammar Strength Radar Area Metric", () => {
    it("computes 0 area when all axes are 0", () => {
      expect(computeRadarArea([0, 0, 0, 0, 0, 0])).toBe(0.0);
    });

    it("computes maximum theoretical hexagonal area when all axes are 1.0", () => {
      // (sqrt(3)/4) * 6 * (1*1) = 1.5 * sqrt(3) ~= 2.5981
      const maxArea = computeRadarArea([1, 1, 1, 1, 1, 1]);
      expect(maxArea).toBeCloseTo(2.5981, 3);
    });

    it("computes expected proportional area for intermediate values", () => {
      const area = computeRadarArea([0.5, 0.5, 0.5, 0.5, 0.5, 0.5]);
      expect(area).toBeCloseTo(2.5981 * 0.25, 3);
    });
  });

  describe("Composite Cognitive Load Index (L)", () => {
    it("returns low load for fast, accurate response without penalties", () => {
      const l = computeCognitiveLoadIndex(1000, 5000, 1.0, 0, 5, 0.0);
      expect(l).toBe(0.07); // 0.35 * (1000/5000) = 0.07
    });

    it("returns high load for high latency, errors, and code switching", () => {
      const l = computeCognitiveLoadIndex(5000, 5000, 0.2, 4, 5, 0.5);
      expect(l).toBeGreaterThan(0.75);
      expect(l).toBeLessThanOrEqual(1.0);
    });

    it("clamps load strictly in [0.0, 1.0] under extreme values", () => {
      expect(computeCognitiveLoadIndex(20000, 5000, 0.0, 20, 5, 2.0)).toBe(1.0);
      expect(computeCognitiveLoadIndex(-500, 5000, 1.5, -2, 5, -1.0)).toBe(0.0);
    });
  });

  describe("Lexicon Directory Filtering & Search Invariants", () => {
    it("filters default flashcards accurately by search query across lemmas and meanings", async () => {
      const { DEFAULT_FLASHCARDS } = await import("@/lib/flashcards/scheduler");
      
      const query = "Modell";
      const matched = DEFAULT_FLASHCARDS.filter(c => 
        c.word_de.toLowerCase().includes(query.toLowerCase()) || 
        c.meaning_l1.toLowerCase().includes(query.toLowerCase())
      );
      expect(matched.length).toBe(1);
      expect(matched[0].lemma_de).toBe("Modell");
      expect(matched[0].gender).toBe("NEUT");
    });

    it("filters default flashcards accurately by German gender", async () => {
      const { DEFAULT_FLASHCARDS } = await import("@/lib/flashcards/scheduler");

      const mascCards = DEFAULT_FLASHCARDS.filter(c => c.gender === "MASC");
      const femCards = DEFAULT_FLASHCARDS.filter(c => c.gender === "FEM");
      const neutCards = DEFAULT_FLASHCARDS.filter(c => c.gender === "NEUT");

      expect(mascCards.length).toBe(1); // der Mietvertrag
      expect(femCards.length).toBe(1);  // die Simulation
      expect(neutCards.length).toBe(2); // das Modell, das Ergebnis
    });
  });
});
