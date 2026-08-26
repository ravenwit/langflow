import { Scenario, DialogueTurn, WordCard, SentencePart } from "./types";
import { analyzeGermanConstituent } from "@/lib/delivery/breakdown";

function makeTurn(speaker: "AI_AGENT" | "USER", text_de: string, text_l1: string): DialogueTurn {
  const words = text_de.replace(/[.,!?;:"'«»()]/g, "").split(/\s+/).filter(Boolean);
  const word_card_set: WordCard[] = words.map((w, idx) => {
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
  const annotated_parts: SentencePart[] = word_card_set.map((card) => ({
    text: card.word_de,
    grammatical_role: card.grammatical_role,
    concept_ids: [],
    lemma_de: card.lemma_de,
    meaning_l1: card.meaning_l1,
    part_of_speech: card.part_of_speech,
    morphology: card.morphology,
    rule_explanation: card.rule_explanation,
  }));
  return { speaker, text_de, text_l1, word_card_set, annotated_parts };
}

export function getFallbackScenario(domain: string, context: string, cefrLevel: string): Scenario {
  const now = new Date().toISOString();

  const dialogueTurns: DialogueTurn[] = [
    makeTurn("AI_AGENT", `Hallo! Willkommen bei unserer Übung zum Thema ${domain}.`, `Hello! Welcome to our exercise about ${domain}.`),
    makeTurn("USER", "Hallo! Ich bin bereit.", "Hello! I am ready."),
    makeTurn("AI_AGENT", "Wunderbar. Lass uns mit einer einfachen Frage beginnen. Was machst du gerne?", `Wonderful. Let's start with a simple question. What do you like to do?`),
    makeTurn("USER", "Ich lerne gerne Deutsch.", "I like learning German."),
    makeTurn("AI_AGENT", "Das ist toll! Deutsch lernen ist sehr interessant.", "That's great! Learning German is very interesting."),
    makeTurn("USER", "Ja, ich übe jeden Tag.", "Yes, I practice every day."),
  ];

  return {
    scenario_id: crypto.randomUUID(),
    generated_at: now,
    domain_tag: domain,
    context_tag: context,
    difficulty_level: cefrLevel as Scenario["difficulty_level"],
    target_grammar_concepts: ["SATZKLAMMER_V2", "AKKUSATIV_OBJEKT"],
    target_vocabulary: ["das Modell", "die Simulation", "optimieren"],
    scenario_premise: `Ein einführendes Fachgespräch über ${domain} im Kontext ${context}.`,
    scenario_premise_l1: `An introductory conversation exploring ${domain} in the context of ${context}.`,
    dialogue_turns: dialogueTurns,
    review_concepts_embedded: ["SATZKLAMMER_V2"],
  };
}