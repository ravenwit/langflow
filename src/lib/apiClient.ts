import type { Scenario, ScaffoldingConfig, DialogueTurn } from "@/lib/scenario/types";
import type { LLMConfig } from "@/lib/scenario/llmClient";
import type { SessionState } from "@/lib/orchestrator/types";
import type { OrchestratorRequest, OrchestratorResponse } from "@/app/api/orchestrator/route";
import type { GenerateScenarioRequest } from "@/app/api/scenario/route";
import type { DeliveryRequest, DeliveryResponse } from "@/app/api/delivery/route";
import type { KinestheticRequest, KinestheticResponse } from "@/app/api/kinesthetic/route";
import type { OralRequest, OralResponse } from "@/app/api/oral/route";
import type { CognitiveLoadRequest, CognitiveLoadResponse } from "@/app/api/cognitive-load/route";
import type { FeedbackRequest, FeedbackResponse } from "@/lib/feedback/types";
import type { UIStateRequest, UIStateResponse } from "@/app/api/ui-state/route";
import type { VocabularyItem, GrammarConcept, UserProfile } from "@/lib/mastery/types";
import {
  writeThroughVocabularyUpdate,
  writeThroughVocabularyInsert,
  writeThroughGrammarUpdate,
  syncPendingMasteryMutations,
  getPendingMasteryMutations,
  getOfflineQueueSize,
  type SyncReport,
  type WriteThroughResult,
} from "@/lib/mastery/offlineCache";

export interface ApiClientResult<T> {
  data?: T;
  warning?: string;
  success: boolean;
}

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem("langflow_auth_session");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.accessToken) {
          headers["Authorization"] = `Bearer ${parsed.accessToken}`;
        }
        if (parsed?.user?.id) {
          headers["X-User-Id"] = parsed.user.id;
        }
      }
    } catch {
      // ignore
    }
  }
  return headers;
}

async function safeFetch<T>(url: string, body: unknown): Promise<ApiClientResult<T>> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      const warningMsg = `⚠️ API Warning [${response.status}] at ${url}: ${errorText || response.statusText}`;
      console.warn(warningMsg);
      return { success: false, warning: warningMsg };
    }

    const data = (await response.json()) as T;
    return { success: true, data };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    const warningMsg = `⚠️ API Connection Failure at ${url}: ${errorMsg}`;
    console.warn(warningMsg);
    return { success: false, warning: warningMsg };
  }
}

export const apiClient = {
  async orchestratorInit(params: {
    session_id: string;
    user_id: string;
    scenario_id?: string;
    estimated_duration_minutes?: number;
  }): Promise<ApiClientResult<OrchestratorResponse>> {
    const payload: OrchestratorRequest = {
      action: "INIT",
      session_id: params.session_id,
      user_id: params.user_id,
      scenario_id: params.scenario_id,
      estimated_duration_minutes: params.estimated_duration_minutes,
    };
    return safeFetch<OrchestratorResponse>("/api/orchestrator", payload);
  },

  async orchestratorAdvance(params: {
    session: SessionState;
    scenario: Scenario;
    current_scaffolding?: ScaffoldingConfig;
    average_processing_lag_ms?: number;
    current_code_switch_rate?: number;
    phase_expected_switch_rate?: number;
  }): Promise<ApiClientResult<OrchestratorResponse>> {
    const payload: OrchestratorRequest = {
      action: "ADVANCE",
      session: params.session,
      scenario: params.scenario,
      current_scaffolding: params.current_scaffolding,
      average_processing_lag_ms: params.average_processing_lag_ms,
      current_code_switch_rate: params.current_code_switch_rate,
      phase_expected_switch_rate: params.phase_expected_switch_rate,
    };
    return safeFetch<OrchestratorResponse>("/api/orchestrator", payload);
  },

  async orchestratorApplyRecovery(params: {
    session: SessionState;
  }): Promise<ApiClientResult<OrchestratorResponse>> {
    const payload: OrchestratorRequest = {
      action: "APPLY_RECOVERY",
      session: params.session,
    };
    return safeFetch<OrchestratorResponse>("/api/orchestrator", payload);
  },

  async orchestratorResumeRecovery(params: {
    session: SessionState;
  }): Promise<ApiClientResult<OrchestratorResponse>> {
    const payload: OrchestratorRequest = {
      action: "RESUME_RECOVERY",
      session: params.session,
    };
    return safeFetch<OrchestratorResponse>("/api/orchestrator", payload);
  },

  async orchestratorClose(params: {
    session: SessionState;
  }): Promise<ApiClientResult<OrchestratorResponse>> {
    const payload: OrchestratorRequest = {
      action: "CLOSE",
      session: params.session,
    };
    return safeFetch<OrchestratorResponse>("/api/orchestrator", payload);
  },

  async generateScenario(params: GenerateScenarioRequest): Promise<ApiClientResult<{ scenario: Scenario; fallback_used: boolean }>> {
    return safeFetch<{ scenario: Scenario; fallback_used: boolean }>("/api/scenario", params);
  },

  async processDelivery(params: DeliveryRequest): Promise<ApiClientResult<DeliveryResponse>> {
    return safeFetch<DeliveryResponse>("/api/delivery", params);
  },

  async processKinestheticTask(params: KinestheticRequest): Promise<ApiClientResult<KinestheticResponse>> {
    return safeFetch<KinestheticResponse>("/api/kinesthetic", params);
  },

  async prepareOral(params: {
    turn: DialogueTurn;
    scaffolding_config: ScaffoldingConfig;
    month_phase: number;
  }): Promise<ApiClientResult<OralResponse>> {
    const payload: OralRequest = {
      action: "PREPARE",
      turn: params.turn,
      scaffolding_config: params.scaffolding_config,
      month_phase: params.month_phase,
    };
    return safeFetch<OralResponse>("/api/oral", payload);
  },

  async processOral(params: {
    turn: DialogueTurn;
    scaffolding_config: ScaffoldingConfig;
    month_phase: number;
    transcript: string;
    response_latency_ms?: number;
    llm_config?: LLMConfig;
  }): Promise<ApiClientResult<OralResponse>> {
    const payload: OralRequest = {
      action: "PROCESS",
      turn: params.turn,
      scaffolding_config: params.scaffolding_config,
      month_phase: params.month_phase,
      transcript: params.transcript,
      response_latency_ms: params.response_latency_ms,
      llm_config: params.llm_config,
    };
    return safeFetch<OralResponse>("/api/oral", payload);
  },

  async calculateCognitiveLoad(params: CognitiveLoadRequest): Promise<ApiClientResult<CognitiveLoadResponse>> {
    return safeFetch<CognitiveLoadResponse>("/api/cognitive-load", params);
  },

  async buildFeedback(params: FeedbackRequest & { llm_config?: LLMConfig }): Promise<ApiClientResult<FeedbackResponse>> {
    return safeFetch<FeedbackResponse>("/api/feedback", params);
  },

  async transitionUiState(params: UIStateRequest): Promise<ApiClientResult<UIStateResponse>> {
    return safeFetch<UIStateResponse>("/api/ui-state", params);
  },

  async saveOnboardingProfile(params: {
    user_id: string;
    raw_interests: string[] | string | Array<Record<string, unknown>>;
    daily_contexts: string[];
    calibration_latencies_ms: number[];
    microphone_consent: boolean;
    native_language?: string;
  }): Promise<ApiClientResult<{ profile: Record<string, unknown> }>> {
    return safeFetch<{ profile: Record<string, unknown> }>("/api/profile/onboarding", params);
  },

  async calculateMasteryScore(params: {
    exposure_count: number;
    correct_production_count: number;
    last_reviewed?: string | null;
    error_log: any[];
  }): Promise<ApiClientResult<{ mastery_score: number }>> {
    return safeFetch<{ mastery_score: number }>("/api/mastery", params);
  },

  async updateVocabularyMastery(params: {
    user_id: string;
    id: string;
    updates: Partial<VocabularyItem>;
  }): Promise<ApiClientResult<WriteThroughResult<void>>> {
    try {
      const res = await writeThroughVocabularyUpdate(params.user_id, params.id, params.updates);
      return {
        success: true,
        data: res,
        warning: res.warning,
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      return {
        success: false,
        warning: `Write-through vocabulary update failure: ${errorMsg}`,
      };
    }
  },

  async insertVocabularyItem(params: {
    user_id: string;
    item: Omit<VocabularyItem, "id" | "created_at" | "updated_at">;
  }): Promise<ApiClientResult<WriteThroughResult<VocabularyItem>>> {
    try {
      const res = await writeThroughVocabularyInsert(params.user_id, params.item);
      return {
        success: true,
        data: res,
        warning: res.warning,
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      return {
        success: false,
        warning: `Write-through vocabulary insert failure: ${errorMsg}`,
      };
    }
  },

  async updateGrammarMastery(params: {
    user_id: string;
    concept_id: string;
    updates: Partial<GrammarConcept>;
  }): Promise<ApiClientResult<WriteThroughResult<void>>> {
    try {
      const res = await writeThroughGrammarUpdate(params.user_id, params.concept_id, params.updates);
      return {
        success: true,
        data: res,
        warning: res.warning,
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      return {
        success: false,
        warning: `Write-through grammar update failure: ${errorMsg}`,
      };
    }
  },

  async syncOfflineMastery(userId?: string): Promise<ApiClientResult<SyncReport>> {
    try {
      const mutations = await getPendingMasteryMutations(userId);
      if (!mutations.length) {
        return {
          success: true,
          data: {
            total_processed: 0,
            synced_count: 0,
            failed_count: 0,
            remaining_pending: 0,
            errors: [],
            timestamp: new Date().toISOString(),
            data_preserved: true,
          },
        };
      }

      // First attempt server sync endpoint
      const serverRes = await safeFetch<SyncReport>("/api/mastery/sync", {
        mutations,
        user_id: userId,
      });

      if (serverRes.success && serverRes.data) {
        // Direct local sync cleanup
        const directReport = await syncPendingMasteryMutations({ userId });
        return { success: true, data: directReport };
      }

      // Fall back to direct client-side sync
      const report = await syncPendingMasteryMutations({ userId });
      return { success: true, data: report };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      return {
        success: false,
        warning: `Offline queue sync failed: ${errorMsg}`,
      };
    }
  },

  async askTutor(params: {
    query: string;
    history?: any[];
    llmConfig?: LLMConfig;
  }): Promise<ApiClientResult<any>> {
    return safeFetch<any>("/api/tutor", params);
  },

  async processSandboxTurn(params: {
    presetId?: string;
    customPreset?: any;
    utterance: string;
    history?: any[];
    llmConfig?: LLMConfig;
  }): Promise<ApiClientResult<any>> {
    return safeFetch<any>("/api/sandbox", params);
  },

  async fetchUserProfile(userId: string): Promise<ApiClientResult<{ profile: UserProfile | null; found: boolean }>> {
    try {
      const res = await fetch(`/api/profile?user_id=${encodeURIComponent(userId)}`, {
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        return { success: false, warning: `Failed to fetch profile: ${res.statusText}` };
      }
      const data = await res.json();
      return { success: true, data };
    } catch (err: any) {
      return { success: false, warning: `Network error fetching profile: ${err?.message}` };
    }
  },

  async saveUserProfileFull(userId: string, profile: Partial<UserProfile>): Promise<ApiClientResult<{ profile: UserProfile }>> {
    return safeFetch<{ profile: UserProfile }>("/api/profile", {
      user_id: userId,
      profile,
    });
  },
};

