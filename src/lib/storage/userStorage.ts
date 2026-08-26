import type { UserProfile } from "@/lib/mastery/types";
import type { ScaffoldingConfig } from "@/lib/scenario/types";
import type { FlashcardItem, GrammarDimension } from "@/lib/flashcards/types";
import type { LLMConfig, LLMProviderType } from "@/lib/scenario/llmClient";
import { getDefaultModelForProvider } from "@/lib/scenario/llmClient";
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

const GLOBAL_PROFILE_KEY = "langflow_global_user_profile";
const GLOBAL_VAULT_KEY = "langflow_global_llm_vault";

export interface MultiProviderVault {
  activeProvider: LLMProviderType;
  keys: Record<LLMProviderType, string>;
  models: Record<LLMProviderType, string>;
}

export function createDefaultLlmVault(): MultiProviderVault {
  return {
    activeProvider: "mistral",
    keys: {
      mistral: "",
      groq: "",
      gemini: "",
      deepseek: "",
      openai: "",
    },
    models: {
      mistral: "mistral-small-latest",
      groq: "llama-3.3-70b-versatile",
      gemini: "gemini-2.0-flash",
      deepseek: "deepseek-chat",
      openai: "gpt-4o-mini",
    },
  };
}

export const DEFAULT_LLM_VAULT: MultiProviderVault = createDefaultLlmVault();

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

    const serialized = JSON.stringify(merged);
    localStorage.setItem(key, serialized);
    localStorage.setItem(GLOBAL_PROFILE_KEY, serialized);
  } catch (e) {
    console.warn(`Failed to save user profile for ${userId}:`, e);
  }
}

export function loadUserProfile(userId: string): UserProfile {
  if (typeof window === "undefined") return DEFAULT_USER_PROFILE(userId);
  try {
    const key = getStorageKey(userId, "profile");
    const raw = localStorage.getItem(key) || localStorage.getItem(GLOBAL_PROFILE_KEY);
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
// 5. User LLM Multi-Provider Vault & Config Persistence
// -------------------------------------------------------------
function isGuestOrLocalUser(userId: string): boolean {
  if (!userId || userId === "default" || userId === "guest" || userId.startsWith("guest_") || userId.startsWith("00000000-0000-0000-0000-000000000001")) {
    return true;
  }
  return false;
}

export function saveUserLlmVault(userId: string, vault: MultiProviderVault): void {
  if (typeof window === "undefined") return;
  try {
    const key = getStorageKey(userId, "llm_vault");
    const sanitized: MultiProviderVault = {
      activeProvider: vault.activeProvider || "mistral",
      keys: {
        mistral: vault.keys?.mistral?.trim() || "",
        groq: vault.keys?.groq?.trim() || "",
        gemini: vault.keys?.gemini?.trim() || "",
        deepseek: vault.keys?.deepseek?.trim() || "",
        openai: vault.keys?.openai?.trim() || "",
      },
      models: {
        mistral: vault.models?.mistral?.trim() || getDefaultModelForProvider("mistral"),
        groq: vault.models?.groq?.trim() || getDefaultModelForProvider("groq"),
        gemini: vault.models?.gemini?.trim() || getDefaultModelForProvider("gemini"),
        deepseek: vault.models?.deepseek?.trim() || getDefaultModelForProvider("deepseek"),
        openai: vault.models?.openai?.trim() || getDefaultModelForProvider("openai"),
      },
    };

    const serialized = JSON.stringify(sanitized);
    localStorage.setItem(key, serialized);
    if (isGuestOrLocalUser(userId)) {
      localStorage.setItem(GLOBAL_VAULT_KEY, serialized);
    }

    // Also sync active config
    const activeConfig: LLMConfig = {
      provider: sanitized.activeProvider,
      apiKey: sanitized.keys[sanitized.activeProvider] || "",
      model: sanitized.models[sanitized.activeProvider] || getDefaultModelForProvider(sanitized.activeProvider),
    };
    localStorage.setItem(getStorageKey(userId, "llm_config"), JSON.stringify(activeConfig));
  } catch (e) {
    console.warn(`Failed to save LLM vault for ${userId}:`, e);
  }
}

export function loadUserLlmVault(userId: string): MultiProviderVault {
  if (typeof window === "undefined") return createDefaultLlmVault();
  try {
    const key = getStorageKey(userId, "llm_vault");
    let raw = localStorage.getItem(key);
    if (!raw && isGuestOrLocalUser(userId)) {
      raw = localStorage.getItem(GLOBAL_VAULT_KEY);
    }

    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        const fallback = createDefaultLlmVault();
        return {
          activeProvider: parsed.activeProvider || "mistral",
          keys: {
            ...fallback.keys,
            ...(parsed.keys || {}),
          },
          models: {
            ...fallback.models,
            ...(parsed.models || {}),
          },
        };
      }
    }

    // Fallback: check legacy single LLMConfig
    const legacyRaw = localStorage.getItem(getStorageKey(userId, "llm_config"));
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as LLMConfig;
      if (legacy && legacy.provider) {
        const vault = createDefaultLlmVault();
        vault.activeProvider = legacy.provider;
        if (legacy.apiKey) vault.keys[legacy.provider] = legacy.apiKey;
        if (legacy.model) vault.models[legacy.provider] = legacy.model;
        return vault;
      }
    }

    return createDefaultLlmVault();
  } catch {
    return createDefaultLlmVault();
  }
}

export function saveUserLlmConfig(userId: string, config: LLMConfig): void {
  if (typeof window === "undefined") return;
  try {
    const vault = loadUserLlmVault(userId);
    vault.activeProvider = config.provider;
    if (config.apiKey !== undefined) {
      vault.keys[config.provider] = config.apiKey.trim();
    }
    if (config.model) {
      vault.models[config.provider] = config.model.trim();
    }
    saveUserLlmVault(userId, vault);
  } catch (e) {
    console.warn(`Failed to save LLM config for ${userId}:`, e);
  }
}

export function loadUserLlmConfig(userId: string): LLMConfig {
  if (typeof window === "undefined") {
    return { provider: "mistral", apiKey: "", model: "mistral-small-latest" };
  }
  try {
    const vault = loadUserLlmVault(userId);
    const activeProvider = vault.activeProvider || "mistral";
    const apiKey = vault.keys[activeProvider] || "";
    const model = vault.models[activeProvider] || getDefaultModelForProvider(activeProvider);
    return { provider: activeProvider, apiKey, model };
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
