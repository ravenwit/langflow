import { GrammarError } from "@/lib/oral/types";

/**
 * Section 15.2 — Grammar Error Detection Prompt Template (grammar_error_detection_v1)
 * Builds the system + user prompt for the LLM grammar analysis call.
 */

export interface GrammarErrorDetectionInput {
  user_utterance: string;
  target_sentence: string;
  target_grammar_concept_labels: string[];
}

export const GRAMMAR_ERROR_DETECTION_SYSTEM = `
You are a precise German language grammar and linguistics analyst. Analyze the user's spoken German utterance against the target sentence and grammatical concepts.
Detect any grammatical errors (such as word order mismatches, incorrect case/declension, wrong verb conjugation, omitted constituents, gender mismatch, or pronunciation/phoneme errors).

Return a valid JSON object with an "errors" array:
{
  "errors": [
    {
      "error_type": "GENDER" | "CASE" | "CONJUGATION" | "WORD_ORDER" | "PRONUNCIATION" | "OMISSION",
      "incorrect_form": "exact incorrect segment",
      "correct_form": "corrected German form",
      "concept_id": "concept-identifier",
      "severity": "CRITICAL" | "MODERATE" | "MINOR"
    }
  ]
}

If no errors are present, return { "errors": [] }.
`;

export function buildGrammarErrorDetectionPrompt(input: GrammarErrorDetectionInput): string {
  const conceptList = input.target_grammar_concept_labels.length > 0
    ? input.target_grammar_concept_labels.join(", ")
    : "(none specified)";

  return `${GRAMMAR_ERROR_DETECTION_SYSTEM}

USER UTTERANCE: ${input.user_utterance}
TARGET SENTENCE: ${input.target_sentence}
GRAMMAR CONCEPTS BEING PRACTICED: ${conceptList}

Return the JSON analysis now:`;
}

/**
 * Robust structural parser for the LLM's grammar error response.
 * Handles both top-level arrays and { "errors": [...] } objects.
 */
export function parseGrammarErrorsResponse(rawJson: string): GrammarError[] {
  try {
    const parsed = JSON.parse(rawJson);
    let list: any[] = [];
    if (Array.isArray(parsed)) {
      list = parsed;
    } else if (parsed && typeof parsed === "object" && Array.isArray(parsed.errors)) {
      list = parsed.errors;
    } else if (parsed && typeof parsed === "object" && Array.isArray(parsed.grammar_errors)) {
      list = parsed.grammar_errors;
    }

    return list
      .filter((e) => e && typeof e === "object")
      .map((e) => ({
        error_type: normalizeErrorType(e.error_type),
        incorrect_form: String(e.incorrect_form ?? ""),
        correct_form: String(e.correct_form ?? ""),
        concept_id: String(e.concept_id ?? ""),
        severity: normalizeSeverity(e.severity),
      }))
      .filter((e) => e.incorrect_form !== "" || e.correct_form !== "");
  } catch {
    return [];
  }
}

function normalizeErrorType(value: unknown): GrammarError["error_type"] {
  const valid = ["GENDER", "CASE", "CONJUGATION", "WORD_ORDER", "PRONUNCIATION", "OMISSION"];
  const upper = String(value || "").toUpperCase().replace(/[^A-Z_]/g, "");
  return valid.includes(upper) ? (upper as GrammarError["error_type"]) : "OMISSION";
}

function normalizeSeverity(value: unknown): GrammarError["severity"] {
  const valid = ["CRITICAL", "MODERATE", "MINOR"];
  const upper = String(value || "").toUpperCase().replace(/[^A-Z_]/g, "");
  return valid.includes(upper) ? (upper as GrammarError["severity"]) : "MODERATE";
}