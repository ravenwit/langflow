import { FeedbackPackage, TurnPerformance } from "./types";
import { GrammarError } from "@/lib/oral/types";
import { resolveCodeSwitch } from "@/lib/oral/processing";

export { deliverFeedback } from "./delivery";

/**
 * Builds a structured feedback package from a turn performance record.
 * Implements Section 13.2 of the blueprint:
 *  - Always lead with communicative success acknowledgment
 *  - Max 1 grammar correction per turn (recast style)
 *  - Selective pronunciation feedback
 *  - Gentle code-switch resolution
 */
import { buildRecastFeedbackPrompt, parseRecastResponse } from "@/lib/prompts/recastFeedback";
import { LLMClient, LLMConfig } from "@/lib/scenario/llmClient";

/**
 * Builds a structured feedback package from a turn performance record (synchronous fallback).
 */
export function buildFeedback(performance: TurnPerformance, turnTextDe?: string): FeedbackPackage {
  const feedback: FeedbackPackage = {
    primary_message:
      performance.lexical_score !== undefined && performance.lexical_score >= 0.7
        ? "Your meaning came through clearly."
        : "Good effort — let's look at this together.",
  };

  const errors = performance.errors_detected || [];
  if (errors.length > 0) {
    const priorityError = selectPriorityError(errors);
    feedback.grammar_correction = buildRecast(priorityError, turnTextDe);
    feedback.rule_reminder = buildRuleReminder(priorityError);
  } else if (turnTextDe) {
    feedback.grammar_correction = `Ja, genau: "${turnTextDe}" — sehr gut formuliert!`;
    feedback.rule_reminder = "Native word order and inflection were applied correctly.";
  }

  if (performance.pronunciation_score && performance.pronunciation_score.problem_phonemes.length > 0) {
    const worstPhoneme = performance.pronunciation_score.problem_phonemes[0];
    feedback.pronunciation_note = `Watch the sound /${worstPhoneme.ipa}/ — ${worstPhoneme.description}.`;
  }

  if (performance.l1_insertions && performance.l1_insertions.length > 0) {
    feedback.codeswitching_note = performance.l1_insertions.map((l1) => {
      const german = resolveCodeSwitch(l1, turnTextDe || "");
      return german ? `${l1} → ${german}` : `${l1} → (German equivalent)`;
    });
  }

  return feedback;
}

/**
 * Builds a structured feedback package asynchronously with live LLM conversational recast tutor.
 */
export async function buildFeedbackAsync(
  performance: TurnPerformance,
  turnTextDe?: string,
  llmConfig?: LLMConfig
): Promise<FeedbackPackage & { is_llm_recast?: boolean }> {
  const feedback: FeedbackPackage & { is_llm_recast?: boolean } = {
    primary_message:
      performance.lexical_score !== undefined && performance.lexical_score >= 0.7
        ? "Your meaning came through clearly."
        : "Good effort — let's look at this together.",
    is_llm_recast: false,
  };

  const errors = performance.errors_detected || [];
  if (errors.length > 0) {
    const priorityError = selectPriorityError(errors);
    const { recast, isLlmGenerated } = await buildRecastAsync(priorityError, turnTextDe, llmConfig);
    feedback.grammar_correction = recast;
    feedback.rule_reminder = buildRuleReminder(priorityError);
    feedback.is_llm_recast = isLlmGenerated;
  } else if (turnTextDe) {
    feedback.grammar_correction = `Ja, genau: "${turnTextDe}" — sehr gut formuliert!`;
    feedback.rule_reminder = "Native word order and inflection were applied correctly.";
  }

  if (performance.pronunciation_score && performance.pronunciation_score.problem_phonemes.length > 0) {
    const worstPhoneme = performance.pronunciation_score.problem_phonemes[0];
    feedback.pronunciation_note = `Watch the sound /${worstPhoneme.ipa}/ — ${worstPhoneme.description}.`;
  }

  if (performance.l1_insertions && performance.l1_insertions.length > 0) {
    feedback.codeswitching_note = performance.l1_insertions.map((l1) => {
      const german = resolveCodeSwitch(l1, turnTextDe || "");
      return german ? `${l1} → ${german}` : `${l1} → (German equivalent)`;
    });
  }

  return feedback;
}

/**
 * Selects the single most diagnostic error to correct.
 * Prefers CRITICAL severity, then the error types most tied to mastery gaps.
 */
function selectPriorityError(errors: GrammarError[]): GrammarError {
  const severityOrder: Record<string, number> = { CRITICAL: 0, MODERATE: 1, MINOR: 2 };
  const diagnosticWeight: Record<string, number> = {
    WORD_ORDER: 0,
    CASE: 1,
    CONJUGATION: 2,
    GENDER: 3,
    OMISSION: 4,
    PRONUNCIATION: 5,
  };

  return [...errors].sort((a, b) => {
    const sevDiff = (severityOrder[a.severity] ?? 1) - (severityOrder[b.severity] ?? 1);
    if (sevDiff !== 0) return sevDiff;
    return (diagnosticWeight[a.error_type] ?? 9) - (diagnosticWeight[b.error_type] ?? 9);
  })[0];
}

/**
 * Asynchronously generates a conversational recast using LLM (recast_feedback_v1)
 * with deterministic template fallback when unconfigured or offline.
 */
async function buildRecastAsync(
  error: GrammarError,
  turnTextDe?: string,
  llmConfig?: LLMConfig
): Promise<{ recast: string; isLlmGenerated: boolean }> {
  const corrected = error.correct_form || turnTextDe || "";
  if (!corrected) return { recast: "", isLlmGenerated: false };

  if (llmConfig?.apiKey) {
    try {
      const prompt = buildRecastFeedbackPrompt({
        incorrect_utterance: error.incorrect_form || "",
        correct_form: corrected,
        conversation_context: turnTextDe || "",
      });

      const client = new LLMClient(llmConfig);
      const rawOutput = await client.generateScenario(prompt, false);
      const parsed = parseRecastResponse(rawOutput);
      if (parsed) {
        return { recast: parsed, isLlmGenerated: true };
      }
    } catch (err) {
      console.warn("LLM conversational recast failed, using default recast fallback:", err);
    }
  }

  return { recast: buildRecast(error, turnTextDe), isLlmGenerated: false };
}

/**
 * Synchronous default recast builder.
 */
function buildRecast(error: GrammarError, turnTextDe?: string): string {
  const corrected = error.correct_form || turnTextDe || "";
  if (!corrected) return "";
  const templates = [
    `Ah, du sagst: "${corrected}" — genau!`,
    `Genau, man sagt: "${corrected}".`,
    `Sehr gut formuliert: "${corrected}".`,
  ];
  const hash = Math.abs(corrected.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0));
  return templates[hash % templates.length];
}

/**
 * Builds a brief rule reminder for the error type.
 */
function buildRuleReminder(error: GrammarError): string {
  const rules: Record<string, string> = {
    GENDER: "Every German noun has an inherent gender (der / die / das) which determines article declension.",
    CASE: "German cases (Nominative, Accusative, Dative, Genitive) signal the grammatical role of nouns in the clause.",
    CONJUGATION: "Finite verb endings must strictly agree with the subject in person and number.",
    WORD_ORDER: "In main declarative clauses, the finite verb occupies Position 2 (V2 rule).",
    OMISSION: "Ensure all core sentence constituents (subject pronoun, auxiliary, or direct object) are present.",
    PRONUNCIATION: "Pay close attention to vowel length and standard German phonemes.",
  };
  return rules[error.error_type] || "Review the grammatical agreement rule for this clause.";
}