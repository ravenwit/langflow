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
});
