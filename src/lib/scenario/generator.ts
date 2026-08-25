import { VocabularyItem, GrammarConcept } from "@/lib/mastery/types";
import { buildGenerationContext, selectDomain, selectContext, selectGrammarConcepts, selectVocabulary, selectNewVocabulary, calculateTurnCount, inferScaffolding, mapPhaseToCefr } from "./selection";
import { buildScenarioPrompt } from "./promptBuilder";
import { LLMClient, LLMConfig } from "./llmClient";
import { generateTTSAudio } from "./ttsClient";
import { validateScenario, ensureScenarioDefaults } from "./validation";
import { getFallbackScenario } from "./templates";
import { GenerationContext, Scenario } from "./types";

export interface GenerateScenarioParams {
  interestDomains: { domain_label: string; domain_weight: number; sub_topics: string[] }[];
  dailyContexts: { label: string }[];
  reviewQueue: (GrammarConcept | VocabularyItem)[];
  allVocabulary: VocabularyItem[];
  cognitiveLoadIndex: number;
  monthPhase: number;
  newItemsIntroducedThisSession: number;
  lastUsedContext?: string;
  llmConfig: LLMConfig;
}

export interface GenerateScenarioResult {
  scenario: Scenario;
  fallbackUsed: boolean;
}

export async function generateScenario(params: GenerateScenarioParams): Promise<GenerateScenarioResult> {
  const context = buildGenerationContext(
    params.interestDomains,
    params.dailyContexts,
    params.reviewQueue,
    params.allVocabulary,
    params.cognitiveLoadIndex,
    params.monthPhase,
    params.lastUsedContext
  );

  // If no API key is provided, immediately use fallback template with explicit flag
  if (!params.llmConfig?.apiKey) {
    console.warn("No LLM API key configured; using default CEFR fallback scenario template.");
    const fallback = getFallbackScenario(context.domain.domain_label, context.context.label, context.cefr_level);
    const scenario = ensureScenarioDefaults(fallback as unknown as Record<string, unknown>);
    scenario.scenario_premise = `${scenario.scenario_premise} [Default Template — LLM Unconfigured]`;
    return { scenario, fallbackUsed: true };
  }

  const prompt = buildScenarioPrompt(context);
  const llmClient = new LLMClient(params.llmConfig);

  let rawOutput = "";
  let parsed: unknown = null;
  let attempts = 0;
  const maxAttempts = 2;
  let lastError: any = null;

  while (attempts < maxAttempts) {
    try {
      rawOutput = await llmClient.generateScenario(prompt);
      const cleaned = LLMClient.cleanJsonContent(rawOutput);
      parsed = JSON.parse(cleaned);
      break;
    } catch (error) {
      attempts++;
      lastError = error;
      console.error(`LLM attempt ${attempts} failed:`, error);
    }
  }

  // If LLM returned valid JSON and passes validation
  if (parsed && typeof parsed === "object") {
    const rawCandidate =
      (parsed as any).scenario && typeof (parsed as any).scenario === "object"
        ? (parsed as any).scenario
        : (parsed as Record<string, unknown>);

    // If candidate does not have domain_tag, context_tag, or difficulty, populate from generation context
    if (!rawCandidate.domain_tag) rawCandidate.domain_tag = context.domain.domain_label;
    if (!rawCandidate.context_tag) rawCandidate.context_tag = context.context.label;
    if (!rawCandidate.difficulty_level) rawCandidate.difficulty_level = context.cefr_level;
    if (!rawCandidate.target_grammar_concepts) rawCandidate.target_grammar_concepts = context.target_grammar.map((g) => g.concept_label);
    if (!rawCandidate.target_vocabulary) rawCandidate.target_vocabulary = context.target_vocab.map((v) => v.lemma_de);

    const scenario = ensureScenarioDefaults(rawCandidate);
    const validation = validateScenario(scenario);
    if (validation.valid && scenario.dialogue_turns.length > 0) {
      await enrichWithTTS(scenario, params.monthPhase);
      return { scenario, fallbackUsed: false };
    } else {
      console.warn("Scenario validation failed, recovering with fallback template:", validation.errors);
    }
  }

  // Graceful recovery with fallback scenario
  console.warn("LLM scenario generation failed; recovering with default CEFR fallback scenario template.");
  const fallback = getFallbackScenario(context.domain.domain_label, context.context.label, context.cefr_level);
  const scenario = ensureScenarioDefaults(fallback as unknown as Record<string, unknown>);
  scenario.scenario_premise = `${scenario.scenario_premise} [Default Fallback — LLM Connection Failed]`;
  return { scenario, fallbackUsed: true };
}

async function enrichWithTTS(scenario: Scenario, monthPhase: number): Promise<void> {
  const ttsSpeed = monthPhase <= 2 ? 0.75 : monthPhase <= 4 ? 0.9 : 1.0;

  const aiTurns = scenario.dialogue_turns.filter((t) => t.speaker === "AI_AGENT");
  for (const turn of aiTurns) {
    try {
      const result = await generateTTSAudio(turn.text_de, ttsSpeed);
      turn.audio_file_ref = result.audioFileRef;
    } catch (error) {
      // In non-TTS environments or if edge-tts not installed, gracefully keep turn text
      turn.audio_file_ref = null;
    }
  }
}