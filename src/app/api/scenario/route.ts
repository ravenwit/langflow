import { NextResponse } from "next/server";
import { generateScenario } from "@/lib/scenario/generator";
import { VocabularyItem, GrammarConcept } from "@/lib/mastery/types";
import { LLMProviderType, LLMConfig, getDefaultEnvLLMConfig } from "@/lib/scenario/llmClient";

export const dynamic = "force-dynamic";

export interface GenerateScenarioRequest {
  interest_domains: { domain_label: string; domain_weight: number; sub_topics: string[] }[];
  daily_contexts: { label: string }[];
  review_queue: (GrammarConcept | VocabularyItem)[];
  all_vocabulary: VocabularyItem[];
  cognitive_load_index: number;
  month_phase: number;
  new_items_introduced_this_session: number;
  last_used_context?: string;
  llm_provider?: LLMProviderType;
  llm_api_key?: string;
  llm_model?: string;
  llm_config?: LLMConfig;
  llmConfig?: LLMConfig;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as GenerateScenarioRequest;
    const {
      interest_domains = [],
      daily_contexts = [],
      review_queue = [],
      all_vocabulary = [],
      cognitive_load_index = 0.2,
      month_phase = 1,
      new_items_introduced_this_session = 0,
      last_used_context,
      llm_provider,
      llm_api_key,
      llm_model,
      llm_config,
      llmConfig,
    } = body;

    const envConfig = getDefaultEnvLLMConfig();
    const configObj = llm_config || llmConfig;
    const provider: LLMProviderType = llm_provider || configObj?.provider || envConfig.provider || "mistral";
    const apiKey = llm_api_key || configObj?.apiKey || (provider === envConfig.provider ? envConfig.apiKey : "");
    const model = llm_model || configObj?.model || (provider === envConfig.provider ? envConfig.model : undefined);

    const result = await generateScenario({
      interestDomains: interest_domains,
      dailyContexts: daily_contexts,
      reviewQueue: review_queue,
      allVocabulary: all_vocabulary,
      cognitiveLoadIndex: cognitive_load_index,
      monthPhase: month_phase,
      newItemsIntroducedThisSession: new_items_introduced_this_session,
      lastUsedContext: last_used_context,
      llmConfig: {
        provider,
        apiKey: apiKey.trim(),
        model: model?.trim(),
      },
    });

    return NextResponse.json({
      scenario: result.scenario,
      fallback_used: result.fallbackUsed,
    });
  } catch (error: any) {
    console.error("Scenario generation failed:", error);
    return NextResponse.json({ error: error?.message || String(error) }, { status: 500 });
  }
}