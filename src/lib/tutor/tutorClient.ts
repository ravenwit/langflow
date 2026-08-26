/**
 * AI Tutor Companion & Structured Entity Extraction Library (Phase 5)
 */

import { LLMClient, LLMConfig } from "@/lib/scenario/llmClient";

export interface TutorExtractedVocab {
  lemma_de: string;
  gender?: "MASC" | "FEM" | "NEUT" | null;
  part_of_speech: string;
  meaning_l1: string;
  example_de: string;
  example_l1: string;
}

export interface TutorExtractedGrammar {
  concept_id: string;
  concept_label: string;
  analytic_breakdown: string;
}

export interface TutorResponse {
  reply: string;
  extracted_vocabulary: TutorExtractedVocab[];
  extracted_grammar: TutorExtractedGrammar[];
  is_llm_generated: boolean;
}

export interface TutorChatMessage {
  id: string;
  sender: "USER" | "AI_TUTOR";
  text: string;
  timestamp: string;
  extracted_items?: TutorExtractedVocab[];
}

export const TUTOR_SYSTEM_PROMPT = `You are the LangFlow German Grammar & Lexicon AI Tutor, an expert PhD linguist and native pedagogue.
Provide clear, engaging, and pedagogically rigorous explanations in English, incorporating authentic German examples and standard German linguistic terms (e.g., Subjekt, Satzklammer, Akkusativobjekt, Dativ-Ergänzung, Wechselpräpositionen).

HARD REQUIREMENTS:
1. Explain with crystal clarity using high-impact structural examples.
2. Extract all discussed German vocabulary words and grammar rules into structured JSON.
3. Return ONLY a valid JSON object matching the schema below, without wrapping markdown fences or introductory chatter.

JSON SCHEMA:
{
  "reply": "string (markdown formatted explanation with bold German words and italicized translations)",
  "extracted_vocabulary": [
    {
      "lemma_de": "string",
      "gender": "MASC" | "FEM" | "NEUT" | null,
      "part_of_speech": "NOUN" | "VERB" | "ADJ" | "ADV" | "PREP",
      "meaning_l1": "string",
      "example_de": "string",
      "example_l1": "string"
    }
  ],
  "extracted_grammar": [
    {
      "concept_id": "string",
      "concept_label": "string",
      "analytic_breakdown": "string"
    }
  ]
}`;

export function buildTutorFallback(userQuery: string): TutorResponse {
  const q = userQuery.toLowerCase();

  if (q.includes("kennen") || q.includes("wissen")) {
    return {
      reply: `In German, both **kennen** and **wissen** translate to *'to know'* in English, but they govern distinct semantic and syntactic domains:

1. **kennen (kannte, gekannt)** — *Familiarity / Acquaintance*:
   - Used with direct noun objects (Akkusativ) denoting people, places, books, or physical entities.
   - *Example:* **„Ich kenne diesen Professor persönlich.“** (*I know this professor personally.*)

2. **wissen (weiß, wusste, gewusst)** — *Factual Information / Cognition*:
   - Used for facts, often introducing subordinate clauses (*dass...*) or indirect questions (*wann, wo, wie*).
   - *Example:* **„Ich weiß, dass der Zug um 14 Uhr ankommt.“** (*I know that the train arrives at 2 PM.*)

**Summary Rule:** If you can substitute *"to be familiar with"*, use **kennen**; if it is a verifiable fact or clause, use **wissen**.`,
      extracted_vocabulary: [
        {
          lemma_de: "kennen",
          gender: null,
          part_of_speech: "VERB",
          meaning_l1: "to know / be familiar with (person, place, thing)",
          example_de: "Ich kenne diese Stadt gut.",
          example_l1: "I know this city well.",
        },
        {
          lemma_de: "wissen",
          gender: null,
          part_of_speech: "VERB",
          meaning_l1: "to know (a fact, information)",
          example_de: "Ich weiß die richtige Antwort.",
          example_l1: "I know the correct answer.",
        },
      ],
      extracted_grammar: [
        {
          concept_id: "verb_kennen_vs_wissen",
          concept_label: "Kennen vs. Wissen Epistemic Distinction",
          analytic_breakdown: "'Kennen' takes direct Akkusativ noun objects (familiarity); 'wissen' governs facts and subordinate clauses.",
        },
      ],
      is_llm_generated: false,
    };
  }

  if (q.includes("wechsel") || q.includes("preposition") || q.includes("präposition")) {
    return {
      reply: `German has **9 Two-Way Prepositions (*Wechselpräpositionen*)**:
**an, auf, hinter, in, neben, über, unter, vor, zwischen**.

They select case dynamically based on spatial semantics:
- **Wohin? (Destination / Dynamic Motion)** ➔ **Akkusativ**:
  - *Example:* **„Ich lege das Buch auf den Tisch.“** (*Akkusativ masculine: den Tisch*)
- **Wo? (Static Location / State)** ➔ **Dativ**:
  - *Example:* **„Das Buch liegt auf dem Tisch.“** (*Dativ masculine: dem Tisch*)

**Linguistic Mnemonic:** *Action towards a target = Akkusativ; Resting in place = Dativ.*`,
      extracted_vocabulary: [
        {
          lemma_de: "legen",
          gender: null,
          part_of_speech: "VERB",
          meaning_l1: "to lay / put flat (dynamic motion ➔ Akkusativ)",
          example_de: "Ich lege den Stift auf den Schreibtisch.",
          example_l1: "I lay the pen onto the desk.",
        },
        {
          lemma_de: "liegen",
          gender: null,
          part_of_speech: "VERB",
          meaning_l1: "to lie / be positioned (static state ➔ Dativ)",
          example_de: "Der Stift liegt auf dem Schreibtisch.",
          example_l1: "The pen is lying on the desk.",
        },
      ],
      extracted_grammar: [
        {
          concept_id: "wechselpraepositionen_akk_dat",
          concept_label: "Wechselpräpositionen Two-Way Case Allocation",
          analytic_breakdown: "Dynamic direction (Wohin?) triggers Akkusativ; static location (Wo?) triggers Dativ.",
        },
      ],
      is_llm_generated: false,
    };
  }

  // General default linguistic response
  return {
    reply: `Here is the linguistic breakdown for your query regarding: *"${userQuery}"*

In standard German morphosyntax, sentence structure is organized around the **Verb-Second (V2) principle** in main clauses and **Verb-Final** in subordinate clauses (*Nebensätze*).

- **Satzklammer (Sentence Bracket):** The finite verb occupies Position 2, while any non-finite verb form (*Partizip II*, *Infinitiv*, or separable prefix) closes the sentence.
- **Case Hierarchy:** Nominativ (Subject) ➔ Akkusativ (Direct Object) ➔ Dativ (Indirect Object / Recipient) ➔ Genitiv (Possession).`,
    extracted_vocabulary: [
      {
        lemma_de: "die Satzklammer",
        gender: "FEM",
        part_of_speech: "NOUN",
        meaning_l1: "sentence bracket (verbal bracket in German syntax)",
        example_de: "Die Satzklammer schließt den Satz ab.",
        example_l1: "The sentence bracket closes the sentence.",
      },
    ],
    extracted_grammar: [
      {
        concept_id: "satzklammer_v2_principle",
        concept_label: "Verb-Second & Satzklammer Architecture",
        analytic_breakdown: "Finite verb in Pos 2, infinite verb complements in final position.",
      },
    ],
    is_llm_generated: false,
  };
}

export async function askTutorAsync(
  query: string,
  history: TutorChatMessage[] = [],
  llmConfig?: LLMConfig
): Promise<TutorResponse> {
  if (!llmConfig?.apiKey) {
    return buildTutorFallback(query);
  }

  try {
    const client = new LLMClient(llmConfig);
    const conversationPrompt = `${TUTOR_SYSTEM_PROMPT}

CONVERSATION HISTORY:
${history.map((m) => `${m.sender === "USER" ? "User" : "AI Tutor"}: ${m.text}`).join("\n")}

USER QUESTION:
${query}

Please provide your pedagogically sound explanation and entity extraction JSON now:`;

    const raw = await client.generateScenario(conversationPrompt);
    const cleaned = LLMClient.cleanJsonContent(raw);
    const parsed = JSON.parse(cleaned);

    if (parsed && typeof parsed === "object" && typeof parsed.reply === "string") {
      return {
        reply: parsed.reply,
        extracted_vocabulary: Array.isArray(parsed.extracted_vocabulary) ? parsed.extracted_vocabulary : [],
        extracted_grammar: Array.isArray(parsed.extracted_grammar) ? parsed.extracted_grammar : [],
        is_llm_generated: true,
      };
    }
  } catch (err) {
    console.warn("LLM Tutor call failed, using linguistic fallback:", err);
  }

  return buildTutorFallback(query);
}
