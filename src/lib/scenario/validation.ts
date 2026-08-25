import { Scenario, DialogueTurn } from "./types";
import { analyzeGermanConstituent } from "@/lib/delivery/breakdown";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateScenario(data: unknown): ValidationResult {
  const errors: string[] = [];

  if (!data || typeof data !== "object") {
    return { valid: false, errors: ["Scenario must be an object"] };
  }

  const scenario = data as Record<string, unknown>;

  const requiredFields = [
    "scenario_id",
    "generated_at",
    "domain_tag",
    "context_tag",
    "difficulty_level",
    "target_grammar_concepts",
    "target_vocabulary",
    "scenario_premise",
    "scenario_premise_l1",
    "dialogue_turns",
    "review_concepts_embedded",
  ];

  for (const field of requiredFields) {
    if (!(field in scenario)) {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (scenario.difficulty_level && !["A1", "A2", "B1", "B2", "C1", "C2"].includes(scenario.difficulty_level as string)) {
    errors.push(`Invalid difficulty_level: ${scenario.difficulty_level}`);
  }

  if (Array.isArray(scenario.dialogue_turns)) {
    if (scenario.dialogue_turns.length === 0) {
      errors.push("dialogue_turns array cannot be empty");
    }
    scenario.dialogue_turns.forEach((turn: unknown, index: number) => {
      const turnErrors = validateDialogueTurn(turn, index);
      errors.push(...turnErrors);
    });
  } else if (scenario.dialogue_turns !== undefined) {
    errors.push("dialogue_turns must be an array");
  }

  return { valid: errors.length === 0, errors };
}

function validateDialogueTurn(turn: unknown, index: number): string[] {
  const errors: string[] = [];
  const t = turn as Record<string, unknown>;

  const requiredTurnFields = ["speaker", "text_de", "text_l1"];
  for (const field of requiredTurnFields) {
    if (!(field in t)) {
      errors.push(`Turn ${index}: missing field ${field}`);
    }
  }

  if (t.speaker && !["AI_AGENT", "USER"].includes(t.speaker as string)) {
    errors.push(`Turn ${index}: invalid speaker ${t.speaker}`);
  }

  if (typeof t.text_de !== "string" || t.text_de.trim().length === 0) {
    errors.push(`Turn ${index}: text_de must be a non-empty string`);
  }

  if (typeof t.text_l1 !== "string" || t.text_l1.trim().length === 0) {
    errors.push(`Turn ${index}: text_l1 must be a non-empty string`);
  }

  return errors;
}

export function ensureScenarioDefaults(data: Record<string, unknown>): Scenario {
  const root = (data.scenario && typeof data.scenario === "object") ? (data.scenario as Record<string, unknown>) : data;
  const meta = (root.metadata && typeof root.metadata === "object") ? (root.metadata as Record<string, unknown>) : {};

  const turnsRaw = Array.isArray(root.dialogue_turns)
    ? root.dialogue_turns
    : Array.isArray(root.dialogue)
      ? root.dialogue
      : Array.isArray(root.turns)
        ? root.turns
        : Array.isArray(root.turns_list)
          ? root.turns_list
          : Array.isArray(data.dialogue_turns)
            ? data.dialogue_turns
            : Array.isArray(data.dialogue)
              ? data.dialogue
              : Array.isArray(data.turns)
                ? data.turns
                : [];

  const turns: DialogueTurn[] = turnsRaw.map((turn: any) => {
    const rawSpeaker = String(turn.speaker || turn.role || "").toUpperCase();
    const speaker = rawSpeaker.includes("USER") || rawSpeaker.includes("LEARNER") ? "USER" : "AI_AGENT";
    const text_de = typeof turn.text_de === "string"
      ? turn.text_de
      : typeof turn.german === "string"
        ? turn.german
        : typeof turn.de === "string"
          ? turn.de
          : typeof turn.text === "string"
            ? turn.text
            : "";
    const text_l1 = typeof turn.text_l1 === "string"
      ? turn.text_l1
      : typeof turn.english === "string"
        ? turn.english
        : typeof turn.en === "string"
          ? turn.en
          : typeof turn.translation === "string"
            ? turn.translation
            : "";

    let word_card_set = turn.word_card_set;
    const words = text_de.replace(/[.,!?;:"'«»()]/g, "").split(/\s+/).filter(Boolean);

    if (!word_card_set || !Array.isArray(word_card_set) || word_card_set.length === 0) {
      if (text_de) {
        word_card_set = words.map((w: string, idx: number) => {
          const analysis = analyzeGermanConstituent(w, idx, words, text_de);
          return {
            word_de: w,
            grammatical_role: analysis.grammatical_role,
            correct_position: idx,
            lemma_de: analysis.lemma_de,
            meaning_l1: analysis.meaning_l1,
            part_of_speech: analysis.part_of_speech,
            morphology: analysis.morphology,
            rule_explanation: analysis.rule_explanation,
          };
        });
      } else {
        word_card_set = [];
      }
    } else {
      // Enrich existing cards
      word_card_set = word_card_set.map((card: any, idx: number) => {
        const analysis = analyzeGermanConstituent(card.word_de || words[idx] || "", idx, words, text_de);
        return {
          word_de: card.word_de || words[idx] || "",
          grammatical_role: card.grammatical_role || analysis.grammatical_role,
          correct_position: typeof card.correct_position === "number" ? card.correct_position : idx,
          lemma_de: card.lemma_de || analysis.lemma_de,
          meaning_l1: card.meaning_l1 || analysis.meaning_l1,
          part_of_speech: card.part_of_speech || analysis.part_of_speech,
          morphology: card.morphology || analysis.morphology,
          rule_explanation: card.rule_explanation || analysis.rule_explanation,
        };
      });
    }

    const annotated_parts =
      Array.isArray(turn.annotated_parts) && turn.annotated_parts.length > 0
        ? turn.annotated_parts.map((p: any) => {
            const analysis = analyzeGermanConstituent(p.text || "", 0, [p.text || ""], text_de);
            return {
              text: p.text,
              grammatical_role: p.grammatical_role || analysis.grammatical_role,
              concept_ids: p.concept_ids || [],
              lemma_de: p.lemma_de || analysis.lemma_de,
              meaning_l1: p.meaning_l1 || analysis.meaning_l1,
              part_of_speech: p.part_of_speech || analysis.part_of_speech,
              morphology: p.morphology || analysis.morphology,
              rule_explanation: p.rule_explanation || analysis.rule_explanation,
            };
          })
        : word_card_set.map((c: any) => ({
            text: c.word_de,
            grammatical_role: c.grammatical_role,
            concept_ids: [],
            lemma_de: c.lemma_de,
            meaning_l1: c.meaning_l1,
            part_of_speech: c.part_of_speech,
            morphology: c.morphology,
            rule_explanation: c.rule_explanation,
          }));

    return {
      speaker,
      text_de,
      text_l1,
      audio_file_ref: turn.audio_file_ref || null,
      visual_cue_ref: turn.visual_cue_ref || null,
      word_card_set: word_card_set || [],
      annotated_parts,
    };
  });

  return {
    scenario_id: String(root.scenario_id || meta.scenario_id || data.scenario_id || crypto.randomUUID()),
    generated_at: String(root.generated_at || meta.generated_at || data.generated_at || new Date().toISOString()),
    domain_tag: String(root.domain_tag || meta.domain || root.domain || data.domain_tag || "general"),
    context_tag: String(root.context_tag || meta.context || root.context || data.context_tag || "general"),
    difficulty_level: (root.difficulty_level || meta.cefr_level || root.cefr_level || data.difficulty_level || "A1") as Scenario["difficulty_level"],
    target_grammar_concepts: (root.target_grammar_concepts || meta.target_grammar || root.target_grammar || data.target_grammar_concepts || []) as string[],
    target_vocabulary: (root.target_vocabulary || meta.target_vocab || root.target_vocab || data.target_vocabulary || []) as string[],
    scenario_premise: String(root.scenario_premise || root.premise || meta.premise || data.scenario_premise || "German dialogue practice"),
    scenario_premise_l1: String(root.scenario_premise_l1 || root.premise_l1 || root.premise_en || meta.premise_l1 || data.scenario_premise_l1 || "German dialogue practice"),
    dialogue_turns: turns,
    review_concepts_embedded: (root.review_concepts_embedded || meta.review_concepts || root.review_concepts || data.review_concepts_embedded || []) as string[],
  };
}