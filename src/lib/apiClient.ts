import { Scenario, ScaffoldingConfig, DialogueTurn } from "@/lib/scenario/types";
import { LLMConfig } from "@/lib/scenario/llmClient";
import { SessionState } from "@/lib/orchestrator/types";
import { OrchestratorRequest, OrchestratorResponse } from "@/app/api/orchestrator/route";
import { GenerateScenarioRequest } from "@/app/api/scenario/route";
import { DeliveryRequest, DeliveryResponse } from "@/app/api/delivery/route";
import { KinestheticRequest, KinestheticResponse } from "@/app/api/kinesthetic/route";
import { OralRequest, OralResponse } from "@/app/api/oral/route";
import { CognitiveLoadRequest, CognitiveLoadResponse } from "@/app/api/cognitive-load/route";
import { FeedbackRequest, FeedbackResponse } from "@/lib/feedback/types";
import { UIStateRequest, UIStateResponse } from "@/app/api/ui-state/route";

export interface ApiClientResult<T> {
  data?: T;
  warning?: string;
  success: boolean;
}

async function safeFetch<T>(url: string, body: unknown): Promise<ApiClientResult<T>> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
};
