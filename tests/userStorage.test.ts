import { describe, it, expect, beforeEach } from "vitest";

// Mock localStorage for Node test runner
class LocalStorageMock {
  store: Record<string, string> = {};
  clear() {
    this.store = {};
  }
  getItem(key: string) {
    return this.store[key] || null;
  }
  setItem(key: string, value: string) {
    this.store[key] = String(value);
  }
  removeItem(key: string) {
    delete this.store[key];
  }
}

const mockStorage = new LocalStorageMock();
(globalThis as any).localStorage = mockStorage;
(globalThis as any).window = { localStorage: mockStorage };

import {
  saveUserProfile,
  loadUserProfile,
  saveUserScaffolding,
  loadUserScaffolding,
  saveUserFlashcards,
  loadUserFlashcards,
  saveUserGrammar,
  loadUserGrammar,
} from "@/lib/storage/userStorage";

describe("Phase 2: Multi-Tenant User-Scoped Storage & Mathematical Invariants", () => {
  beforeEach(() => {
    mockStorage.clear();
  });

  it("isolates data completely between User A and User B", () => {
    const userA = "11111111-1111-1111-1111-111111111111";
    const userB = "22222222-2222-2222-2222-222222222222";

    saveUserProfile(userA, {
      interest_domains: [{ domain_label: "Robotics & Control", domain_weight: 0.9, sub_topics: [], vocabulary_anchors: [] }],
    });

    saveUserProfile(userB, {
      interest_domains: [{ domain_label: "Bavarian History", domain_weight: 0.8, sub_topics: [], vocabulary_anchors: [] }],
    });

    const profA = loadUserProfile(userA);
    const profB = loadUserProfile(userB);

    expect(profA.interest_domains[0].domain_label).toBe("Robotics & Control");
    expect(profB.interest_domains[0].domain_label).toBe("Bavarian History");
  });

  it("enforces mathematical sanity bounds on cognitive metrics and domain weights", () => {
    const userId = "33333333-3333-3333-3333-333333333333";

    saveUserProfile(userId, {
      interest_domains: [{ domain_label: "Physics", domain_weight: 5.0, sub_topics: [], vocabulary_anchors: [] }],
      cognitive_profile: {
        average_processing_lag_ms: 50000, // exceeds 10000ms bound
        oral_production_comfort: 2.5, // exceeds 1.0 bound
        anxiety_signals_detected: 0,
        working_memory_load_tolerance: "HIGH",
        preferred_input_modality: "BALANCED",
        current_month_phase: 2,
      },
    });

    const profile = loadUserProfile(userId);
    expect(profile.interest_domains[0].domain_weight).toBe(1.0); // clamped to 1.0
    expect(profile.cognitive_profile.average_processing_lag_ms).toBe(10000); // clamped to 10000
    expect(profile.cognitive_profile.oral_production_comfort).toBe(1.0); // clamped to 1.0
  });

  it("enforces scaffolding timers and speech rate boundary conditions", () => {
    const userId = "44444444-4444-4444-4444-444444444444";

    saveUserScaffolding(userId, { oral_prep_time_seconds: 120 }, 3.5);

    const { scaffolding, ttsSpeed } = loadUserScaffolding(userId);
    expect(scaffolding.oral_prep_time_seconds).toBe(60); // clamped max 60s
    expect(ttsSpeed).toBe(1.5); // clamped max 1.5x
  });

  it("recomputes and preserves flashcard retrievability on load", () => {
    const userId = "55555555-5555-5555-5555-555555555555";

    const customCard = {
      id: "fc-test-1",
      word_de: "die Entropie",
      lemma_de: "Entropie",
      gender: "FEM" as const,
      part_of_speech: "Noun (Feminine)",
      meaning_l1: "entropy",
      sample_sentence_de: "Die Entropie des Systems nimmt zu.",
      sample_sentence_l1: "The entropy of the system increases.",
      rule_explanation: "Feminine noun ending in '-ie'.",
      cefr_level: "B1" as const,
      stability: 5.0,
      ease_factor: 2.5,
      interval_days: 5,
      consecutive_correct: 2,
      total_reviews: 3,
      retrievability: 1.0,
      last_reviewed_at: new Date(Date.now() - 86400000).toISOString(),
      next_review_due_at: new Date().toISOString(),
    };

    saveUserFlashcards(userId, [customCard]);
    const loaded = loadUserFlashcards(userId);

    expect(loaded.length).toBe(1);
    expect(loaded[0].word_de).toBe("die Entropie");
    // After 1 day with stability 5: exp(-1/5) = 0.8187 < 0.85
    expect(loaded[0].retrievability).toBeCloseTo(0.8187, 2);
  });
});
