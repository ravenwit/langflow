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

import { authClient, createGuestUser } from "@/lib/auth/authClient";
import {
  saveUserLlmConfig,
  loadUserLlmConfig,
  saveUserProfile,
  loadUserProfile,
  saveUserScaffolding,
  loadUserScaffolding,
  saveUserFlashcards,
  loadUserFlashcards,
  saveUserGrammar,
  loadUserGrammar,
  migrateGuestDataToUser,
  clearUserData,
} from "@/lib/storage/userStorage";

describe("Security & Multi-Tenant Isolation Suite (vul_fix)", () => {
  beforeEach(() => {
    mockStorage.clear();
  });

  it("VULN-04: Prevents cross-tenant LLM API Key exfiltration", () => {
    const userA = "11111111-1111-1111-1111-111111111111";
    const userB = "22222222-2222-2222-2222-222222222222";

    // User A configures a sensitive private API key
    saveUserLlmConfig(userA, {
      provider: "openai",
      apiKey: "sk-secret-user-a-private-key",
      model: "gpt-4o",
    });

    // Verify User A has their key
    const configA = loadUserLlmConfig(userA);
    expect(configA.apiKey).toBe("sk-secret-user-a-private-key");

    // Verify User B (or guest) does NOT receive User A's API key
    const configB = loadUserLlmConfig(userB);
    expect(configB.apiKey).toBe("");
    expect(configB.provider).toBe("mistral");

    // Verify no unnamespaced global key exists
    expect(mockStorage.getItem("langflow_llm_config")).toBeNull();
  });

  it("VULN-03: Enforces deterministic offline UUIDs for session continuity", async () => {
    const res1 = await authClient.signIn({
      email: "professor@tum.de",
      password: "SafePassword!123",
    });

    const res2 = await authClient.signIn({
      email: "professor@tum.de",
      password: "SafePassword!123",
    });

    expect(res1.user).not.toBeNull();
    expect(res2.user).not.toBeNull();
    // Both logins must resolve to the identical deterministic UUID
    expect(res1.user?.id).toBe(res2.user?.id);
    expect(res1.user?.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  });

  it("VULN-03: Rejects sign-up and sign-in when password is empty or too short", async () => {
    // Missing password
    const resNoPass = await authClient.signUp({
      email: "student@tum.de",
      password: "",
    });
    expect(resNoPass.user).toBeNull();
    expect(resNoPass.error?.message).toContain("at least 6 characters");

    // Short password
    const resShort = await authClient.signUp({
      email: "student@tum.de",
      password: "123",
    });
    expect(resShort.user).toBeNull();
    expect(resShort.error?.message).toContain("at least 6 characters");

    // Sign-in without password
    const resSignInNoPass = await authClient.signIn({
      email: "student@tum.de",
      password: "",
    });
    expect(resSignInNoPass.user).toBeNull();
    expect(resSignInNoPass.error?.message).toContain("password");
  });

  it("Cleans up temporary guest records on migration to prevent storage bloat", () => {
    const guest = createGuestUser();
    const newUser = "33333333-3333-3333-3333-333333333333";

    saveUserProfile(guest.id, {
      interest_domains: [{ domain_label: "Aeroacoustics", domain_weight: 1.0, sub_topics: [], vocabulary_anchors: [] }],
    });

    // Ensure guest data was written
    expect(loadUserProfile(guest.id).interest_domains[0].domain_label).toBe("Aeroacoustics");

    // Migrate to authenticated user
    migrateGuestDataToUser(guest.id, newUser);

    // Verify user received data
    expect(loadUserProfile(newUser).interest_domains[0].domain_label).toBe("Aeroacoustics");

    // Verify guest storage was cleaned up
    expect(mockStorage.getItem(`langflow_${guest.id}_profile`)).toBeNull();
  });

  it("Enforces mathematical sanity bounds against malicious inputs", () => {
    const testUser = "44444444-4444-4444-4444-444444444444";

    saveUserProfile(testUser, {
      interest_domains: [
        { domain_label: "Nanotech", domain_weight: -99.9, sub_topics: [], vocabulary_anchors: [] },
        { domain_label: "Robotics", domain_weight: 999.9, sub_topics: [], vocabulary_anchors: [] },
      ],
      cognitive_profile: {
        average_processing_lag_ms: -5000,
        oral_production_comfort: -2.0,
        anxiety_signals_detected: 0,
        working_memory_load_tolerance: "MEDIUM",
        preferred_input_modality: "BALANCED",
        current_month_phase: 2,
      },
    });

    const sanitized = loadUserProfile(testUser);
    expect(sanitized.interest_domains[0].domain_weight).toBe(0.1); // min clamped
    expect(sanitized.interest_domains[1].domain_weight).toBe(1.0); // max clamped
    expect(sanitized.cognitive_profile.average_processing_lag_ms).toBe(500); // min clamped (500ms)
    expect(sanitized.cognitive_profile.oral_production_comfort).toBe(0.0); // min clamped (0.0)
  });

  it("Enforces complete data isolation across ALL data types between Tenant 1 and Tenant 2", () => {
    const tenant1 = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    const tenant2 = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

    // 1. Profiles & Interest Anchors
    saveUserProfile(tenant1, {
      interest_domains: [{ domain_label: "Computational Physics", domain_weight: 0.95, sub_topics: ["simulation"], vocabulary_anchors: ["Modell"] }],
      cefr_sub_level: "B1.2",
    });
    saveUserProfile(tenant2, {
      interest_domains: [{ domain_label: "Biomedical Engineering", domain_weight: 0.75, sub_topics: ["genomics"], vocabulary_anchors: ["Sequenz"] }],
      cefr_sub_level: "A2.1",
    });

    // 2. Scaffolding & TTS Preferences
    saveUserScaffolding(tenant1, { show_l1_translation: false, oral_prep_time_seconds: 40 }, 1.15);
    saveUserScaffolding(tenant2, { show_l1_translation: true, oral_prep_time_seconds: 15 }, 0.75);

    // 3. Flashcards Bank
    saveUserFlashcards(tenant1, [
      {
        id: "fc-t1",
        word_de: "das Quantensystem",
        lemma_de: "Quantensystem",
        gender: "NEUT",
        part_of_speech: "Noun",
        meaning_l1: "quantum system",
        sample_sentence_de: "Das Quantensystem ist stabil.",
        sample_sentence_l1: "The quantum system is stable.",
        rule_explanation: "Neuter noun",
        cefr_level: "B1",
        stability: 4.5,
        ease_factor: 2.6,
        interval_days: 4,
        consecutive_correct: 3,
        total_reviews: 4,
        retrievability: 0.95,
        last_reviewed_at: new Date().toISOString(),
        next_review_due_at: new Date().toISOString(),
      },
    ]);
    saveUserFlashcards(tenant2, [
      {
        id: "fc-t2",
        word_de: "die Zellkultur",
        lemma_de: "Zellkultur",
        gender: "FEM",
        part_of_speech: "Noun",
        meaning_l1: "cell culture",
        sample_sentence_de: "Die Zellkultur wächst schnell.",
        sample_sentence_l1: "The cell culture grows fast.",
        rule_explanation: "Feminine noun",
        cefr_level: "A2",
        stability: 2.0,
        ease_factor: 2.4,
        interval_days: 2,
        consecutive_correct: 1,
        total_reviews: 2,
        retrievability: 0.88,
        last_reviewed_at: new Date().toISOString(),
        next_review_due_at: new Date().toISOString(),
      },
    ]);

    // 4. Grammar Mastery Dimensions
    saveUserGrammar(tenant1, [
      { id: "PERFEKT_HABEN", name: "Perfekt mit haben", category: "VERB_TENSES", cefr_level: "A2", description: "Past tense", score: 0.92 },
      { id: "AKKUSATIV_OBJECT", name: "Akkusativ-Objekt", category: "CASE_DECLENSIONS", cefr_level: "A2", description: "Direct object", score: 0.88 },
      { id: "DATIV_PREPOSITION", name: "Dativ-Präpositionen", category: "PREPOSITIONS", cefr_level: "A2", description: "Dative prepositions", score: 0.79 },
      { id: "WEIL_SUBORDINATION", name: "Nebensätze mit weil", category: "SYNTAX", cefr_level: "A2", description: "Subordination", score: 0.65 },
      { id: "MODAL_VERBEN", name: "Modalverben im Präsens", category: "VERB_TENSES", cefr_level: "A2", description: "Modal verbs", score: 0.85 },
      { id: "ADJEKTIV_DEKLINATION", name: "Adjektivdeklination Typ 1", category: "DECLENSIONS", cefr_level: "A2", description: "Adjective endings", score: 0.70 },
    ]);
    saveUserGrammar(tenant2, [
      { id: "PERFEKT_HABEN", name: "Perfekt mit haben", category: "VERB_TENSES", cefr_level: "A2", description: "Past tense", score: 0.45 },
      { id: "AKKUSATIV_OBJECT", name: "Akkusativ-Objekt", category: "CASE_DECLENSIONS", cefr_level: "A2", description: "Direct object", score: 0.50 },
      { id: "DATIV_PREPOSITION", name: "Dativ-Präpositionen", category: "PREPOSITIONS", cefr_level: "A2", description: "Dative prepositions", score: 0.40 },
      { id: "WEIL_SUBORDINATION", name: "Nebensätze mit weil", category: "SYNTAX", cefr_level: "A2", description: "Subordination", score: 0.35 },
      { id: "MODAL_VERBEN", name: "Modalverben im Präsens", category: "VERB_TENSES", cefr_level: "A2", description: "Modal verbs", score: 0.60 },
      { id: "ADJEKTIV_DEKLINATION", name: "Adjektivdeklination Typ 1", category: "DECLENSIONS", cefr_level: "A2", description: "Adjective endings", score: 0.30 },
    ]);

    // 5. LLM Configurations & Secrets
    saveUserLlmConfig(tenant1, { provider: "deepseek", apiKey: "sk-tenant-1-deepseek", model: "deepseek-chat" });
    saveUserLlmConfig(tenant2, { provider: "groq", apiKey: "gsk_tenant_2_groq", model: "llama-3.3-70b-versatile" });

    // --- VERIFY TENANT 1 READS ONLY TENANT 1 DATA ---
    const t1Profile = loadUserProfile(tenant1);
    const t1Scaffolding = loadUserScaffolding(tenant1);
    const t1Cards = loadUserFlashcards(tenant1);
    const t1Grammar = loadUserGrammar(tenant1);
    const t1Llm = loadUserLlmConfig(tenant1);

    expect(t1Profile.interest_domains[0].domain_label).toBe("Computational Physics");
    expect(t1Profile.cefr_sub_level).toBe("B1.2");
    expect(t1Scaffolding.scaffolding.show_l1_translation).toBe(false);
    expect(t1Scaffolding.scaffolding.oral_prep_time_seconds).toBe(40);
    expect(t1Scaffolding.ttsSpeed).toBe(1.15);
    expect(t1Cards.length).toBe(1);
    expect(t1Cards[0].word_de).toBe("das Quantensystem");
    expect(t1Grammar[0].score).toBe(0.92);
    expect(t1Llm.provider).toBe("deepseek");
    expect(t1Llm.apiKey).toBe("sk-tenant-1-deepseek");

    // --- VERIFY TENANT 2 READS ONLY TENANT 2 DATA ---
    const t2Profile = loadUserProfile(tenant2);
    const t2Scaffolding = loadUserScaffolding(tenant2);
    const t2Cards = loadUserFlashcards(tenant2);
    const t2Grammar = loadUserGrammar(tenant2);
    const t2Llm = loadUserLlmConfig(tenant2);

    expect(t2Profile.interest_domains[0].domain_label).toBe("Biomedical Engineering");
    expect(t2Profile.cefr_sub_level).toBe("A2.1");
    expect(t2Scaffolding.scaffolding.show_l1_translation).toBe(true);
    expect(t2Scaffolding.scaffolding.oral_prep_time_seconds).toBe(15);
    expect(t2Scaffolding.ttsSpeed).toBe(0.75);
    expect(t2Cards.length).toBe(1);
    expect(t2Cards[0].word_de).toBe("die Zellkultur");
    expect(t2Grammar[0].score).toBe(0.45);
    expect(t2Llm.provider).toBe("groq");
    expect(t2Llm.apiKey).toBe("gsk_tenant_2_groq");
  });
});
