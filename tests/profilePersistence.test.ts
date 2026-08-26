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

import { saveUserProfile, loadUserProfile, saveUserScaffolding, loadUserScaffolding } from "@/lib/storage/userStorage";

describe("Phase 3: Interest Anchors & Scaffolding Persistence Across Sessions", () => {
  beforeEach(() => {
    mockStorage.clear();
  });

  it("persists and restores Personal Interest Anchors across simulated session reloads", () => {
    const userId = "66666666-6666-6666-6666-666666666666";

    // 1. User configures custom interest anchors
    const customAnchors = [
      "Computational Fluid Dynamics",
      "Austrian Alpine Hiking",
      "Berlin Renewable Energy",
    ];

    saveUserProfile(userId, {
      interest_domains: customAnchors.map((label) => ({
        domain_label: label,
        domain_weight: 1.0,
        sub_topics: [],
        vocabulary_anchors: [],
      })),
    });

    // 2. Simulate page reload / new session
    const restoredProfile = loadUserProfile(userId);

    expect(restoredProfile.interest_domains.length).toBe(3);
    expect(restoredProfile.interest_domains[0].domain_label).toBe("Computational Fluid Dynamics");
    expect(restoredProfile.interest_domains[1].domain_label).toBe("Austrian Alpine Hiking");
    expect(restoredProfile.interest_domains[2].domain_label).toBe("Berlin Renewable Energy");
  });

  it("persists and restores custom scaffolding & TTS playback speed", () => {
    const userId = "77777777-7777-7777-7777-777777777777";

    saveUserScaffolding(
      userId,
      {
        show_l1_translation: false,
        show_grammar_labels: false,
        oral_prep_time_seconds: 35,
      },
      0.95
    );

    // Simulate session reload
    const { scaffolding, ttsSpeed } = loadUserScaffolding(userId);

    expect(scaffolding.show_l1_translation).toBe(false);
    expect(scaffolding.show_grammar_labels).toBe(false);
    expect(scaffolding.oral_prep_time_seconds).toBe(35);
    expect(ttsSpeed).toBe(0.95);
  });
});
