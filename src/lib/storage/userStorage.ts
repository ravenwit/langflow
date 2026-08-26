import type { UserProfile } from "@/lib/mastery/types";
import type { ScaffoldingConfig } from "@/lib/scenario/types";
import type { FlashcardItem, GrammarDimension } from "@/lib/flashcards/types";
import type { LLMConfig } from "@/lib/scenario/llmClient";
import { DEFAULT_FLASHCARDS, DEFAULT_GRAMMAR_DIMENSIONS, calculateRetrievability } from "@/lib/flashcards/scheduler";
import { ensureUuid } from "@/lib/utils/uuid";

export const DEFAULT_SCAFFOLDING: ScaffoldingConfig = {
  show_l1_translation: true,
  show_grammar_labels: true,
  word_cards_presorted: false,
  oral_prep_time_seconds: 20,
  codeswitching_invite_shown: true,
};

export const DEFAULT_USER_PROFILE = (userId: string): UserProfile => ({
  user_id: ensureUuid(userId),
  current_month_phase: 2,
  native_language: "en",
  code_switch_frequency: 0.2,
  total_sessions: 14,
  total_minutes: 210,
  session_log: [],
  created_at: new Date().toISOString(),
  interest_domains: [
    { domain_label: "computational physics", domain_weight: 0.85, sub_topics: ["phase space", "simulation"], vocabulary_anchors: ["Modell", "Simulation"] },
    { domain_label: "academic collaboration", domain_weight: 0.65, sub_topics: ["lab research", "publications"], vocabulary_anchors: ["Ergebnis", "prüfen"] },
  ],
  daily_contexts: [{ label: "academic collaboration" }],
  cognitive_profile: {
    average_processing_lag_ms: 2200,
    oral_production_comfort: 0.45,
    anxiety_signals_detected: 0,
    working_memory_load_tolerance: "MEDIUM",
    preferred_input_modality: "BALANCED",
    current_month_phase: 2,
  },
  cefr_sub_level: "A2.2",
});

function getStorageKey(userId: string, key: string): string {
  const safeId = ensureUuid(userId);
  return `langflow_${safeId}_${key}`;
}

// -------------------------------------------------------------
// 1. User Profile & Interest Anchors Persistence
// -------------------------------------------------------------
export function saveUserProfile(userId: string, profile: Partial<UserProfile>): void {
  if (typeof window === "undefined") return;
  try {
    const key = getStorageKey(userId, "profile");
    const existing = loadUserProfile(userId);
    const merged: UserProfile = {
      ...existing,
      ...profile,
      user_id: ensureUuid(userId),
      updated_at: new Date().toISOString(),
    };

    // Mathematical sanity checks:
    if (merged.interest_domains) {
      merged.interest_domains = merged.interest_domains.map((d) => ({
        ...d,
        domain_weight: Math.max(0.1, Math.min(1.0, isNaN(d.domain_weight) ? 0.8 : d.domain_weight)),
      }));
    }
    if (merged.cognitive_profile) {
      const lag = merged.cognitive_profile.average_processing_lag_ms;
      merged.cognitive_profile.average_processing_lag_ms = Math.max(
        500,
        Math.min(10000, typeof lag === "number" && !isNaN(lag) ? lag : 2200)
      );
      const comfort = merged.cognitive_profile.oral_production_comfort;
      merged.cognitive_profile.oral_production_comfort = Math.max(
        0.0,
        Math.min(1.0, typeof comfort === "number" && !isNaN(comfort) ? comfort : 0.45)
      );
    }

    localStorage.setItem(key, JSON.stringify(merged));
  } catch (e) {
    console.warn(`Failed to save user profile for ${userId}:`, e);
  }
}

export function loadUserProfile(userId: string): UserProfile {
  if (typeof window === "undefined") return DEFAULT_USER_PROFILE(userId);
  try {
    const key = getStorageKey(userId, "profile");
    const raw = localStorage.getItem(key);
    if (!raw) return DEFAULT_USER_PROFILE(userId);

    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return {
        ...DEFAULT_USER_PROFILE(userId),
        ...parsed,
        user_id: ensureUuid(userId),
      };
    }
    return DEFAULT_USER_PROFILE(userId);
  } catch {
    return DEFAULT_USER_PROFILE(userId);
  }
}

// -------------------------------------------------------------
// 2. Scaffolding & Audio Settings Persistence
// -------------------------------------------------------------
export function saveUserScaffolding(
  userId: string,
  scaffolding: Partial<ScaffoldingConfig>,
  ttsSpeed?: number
): void {
  if (typeof window === "undefined") return;
  try {
    const key = getStorageKey(userId, "scaffolding");
    const existing = loadUserScaffolding(userId);
    const speed = ttsSpeed !== undefined ? Math.max(0.5, Math.min(1.5, ttsSpeed)) : existing.ttsSpeed;

    const sanitizedScaffolding: ScaffoldingConfig = {
      ...existing.scaffolding,
      ...scaffolding,
      oral_prep_time_seconds: Math.max(
        5,
        Math.min(60, scaffolding.oral_prep_time_seconds ?? existing.scaffolding.oral_prep_time_seconds ?? 20)
      ),
    };

    localStorage.setItem(key, JSON.stringify({ scaffolding: sanitizedScaffolding, ttsSpeed: speed }));
  } catch (e) {
    console.warn(`Failed to save scaffolding for ${userId}:`, e);
  }
}

export function loadUserScaffolding(
  userId: string
): { scaffolding: ScaffoldingConfig; ttsSpeed: number } {
  if (typeof window === "undefined") {
    return { scaffolding: DEFAULT_SCAFFOLDING, ttsSpeed: 0.85 };
  }
  try {
    const key = getStorageKey(userId, "scaffolding");
    const raw = localStorage.getItem(key);
    if (!raw) return { scaffolding: DEFAULT_SCAFFOLDING, ttsSpeed: 0.85 };

    const parsed = JSON.parse(raw);
    return {
      scaffolding: { ...DEFAULT_SCAFFOLDING, ...(parsed.scaffolding || {}) },
      ttsSpeed: typeof parsed.ttsSpeed === "number" ? Math.max(0.5, Math.min(1.5, parsed.ttsSpeed)) : 0.85,
    };
  } catch {
    return { scaffolding: DEFAULT_SCAFFOLDING, ttsSpeed: 0.85 };
  }
}

// -------------------------------------------------------------
// 3. User Flashcards Persistence with Spaced Repetition Math
// -------------------------------------------------------------
export function saveUserFlashcards(userId: string, cards: FlashcardItem[]): void {
  if (typeof window === "undefined") return;
  try {
    const key = getStorageKey(userId, "flashcards");
    const sanitized = cards.map((c) => ({
      ...c,
      stability: Math.max(0.1, isNaN(c.stability) ? 1.0 : c.stability),
      ease_factor: Math.max(1.3, isNaN(c.ease_factor) ? 2.5 : c.ease_factor),
      retrievability: Math.max(0.0, Math.min(1.0, isNaN(c.retrievability) ? 1.0 : c.retrievability)),
    }));
    localStorage.setItem(key, JSON.stringify(sanitized));
  } catch (e) {
    console.warn(`Failed to save flashcards for ${userId}:`, e);
  }
}

export function loadUserFlashcards(userId: string): FlashcardItem[] {
  if (typeof window === "undefined") return DEFAULT_FLASHCARDS;
  try {
    const key = getStorageKey(userId, "flashcards");
    const raw = localStorage.getItem(key);
    if (!raw) return DEFAULT_FLASHCARDS;

    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      // Recalculate retrievabilities dynamically
      return parsed.map((card: FlashcardItem) => {
        if (card.last_reviewed_at) {
          const elapsedDays = (Date.now() - new Date(card.last_reviewed_at).getTime()) / 86400000;
          const currentR = calculateRetrievability(elapsedDays, card.stability);
          return { ...card, retrievability: currentR };
        }
        return card;
      });
    }
    return DEFAULT_FLASHCARDS;
  } catch {
    return DEFAULT_FLASHCARDS;
  }
}

// -------------------------------------------------------------
// 4. User Grammar Mastery Dimensions Persistence
// -------------------------------------------------------------
export function saveUserGrammar(userId: string, dimensions: GrammarDimension[]): void {
  if (typeof window === "undefined") return;
  try {
    const key = getStorageKey(userId, "grammar_dimensions");
    const sanitized = dimensions.map((d) => ({
      ...d,
      score: Math.max(0.0, Math.min(1.0, isNaN(d.score) ? 0.5 : d.score)),
    }));
    localStorage.setItem(key, JSON.stringify(sanitized));
  } catch (e) {
    console.warn(`Failed to save grammar dimensions for ${userId}:`, e);
  }
}

export function loadUserGrammar(userId: string): GrammarDimension[] {
  if (typeof window === "undefined") return DEFAULT_GRAMMAR_DIMENSIONS;
  try {
    const key = getStorageKey(userId, "grammar_dimensions");
    const raw = localStorage.getItem(key);
    if (!raw) return DEFAULT_GRAMMAR_DIMENSIONS;

    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 6) {
      return parsed;
    }
    return DEFAULT_GRAMMAR_DIMENSIONS;
  } catch {
    return DEFAULT_GRAMMAR_DIMENSIONS;
  }
}

// -------------------------------------------------------------
// 5. User LLM Config Persistence
// -------------------------------------------------------------
export function saveUserLlmConfig(userId: string, config: LLMConfig): void {
  if (typeof window === "undefined") return;
  try {
    const key = getStorageKey(userId, "llm_config");
    localStorage.setItem(key, JSON.stringify(config));
  } catch (e) {
    console.warn(`Failed to save LLM config for ${userId}:`, e);
  }
}

export function loadUserLlmConfig(userId: string): LLMConfig {
  if (typeof window === "undefined") {
    return { provider: "mistral", apiKey: "", model: "mistral-small-latest" };
  }
  try {
    const key = getStorageKey(userId, "llm_config");
    const raw = localStorage.getItem(key);
    if (!raw) return { provider: "mistral", apiKey: "", model: "mistral-small-latest" };
    return JSON.parse(raw);
  } catch {
    return { provider: "mistral", apiKey: "", model: "mistral-small-latest" };
  }
}

// -------------------------------------------------------------
// 6. User Data Cleanup & Guest to Authenticated Account Migration
// -------------------------------------------------------------
export function clearUserData(userId: string): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    const keys = ["profile", "scaffolding", "flashcards", "grammar_dimensions", "llm_config"];
    for (const k of keys) {
      localStorage.removeItem(getStorageKey(userId, k));
    }
  } catch (e) {
    console.warn(`Failed to clear user data for ${userId}:`, e);
  }
}

export function migrateGuestDataToUser(guestUserId: string, newUserId: string): void {
  if (typeof window === "undefined") return;
  if (!guestUserId || !newUserId || guestUserId === newUserId) return;

  try {
    const guestProfile = loadUserProfile(guestUserId);
    const guestScaffolding = loadUserScaffolding(guestUserId);
    const guestCards = loadUserFlashcards(guestUserId);
    const guestGrammar = loadUserGrammar(guestUserId);
    const guestLlm = loadUserLlmConfig(guestUserId);

    saveUserProfile(newUserId, { ...guestProfile, user_id: ensureUuid(newUserId) });
    saveUserScaffolding(newUserId, guestScaffolding.scaffolding, guestScaffolding.ttsSpeed);
    saveUserFlashcards(newUserId, guestCards);
    saveUserGrammar(newUserId, guestGrammar);
    if (guestLlm.apiKey) {
      saveUserLlmConfig(newUserId, guestLlm);
    }

    // Clean up temporary guest records to prevent storage quota leakage
    clearUserData(guestUserId);

    console.log(`Successfully migrated guest data (${guestUserId}) to authenticated user (${newUserId})`);
  } catch (err) {
    console.warn("Failed to migrate guest data:", err);
  }
}
