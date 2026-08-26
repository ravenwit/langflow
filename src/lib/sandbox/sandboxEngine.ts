/**
 * Conversation Sandbox Roleplay Simulator Engine (Phase 6)
 */

import { LLMClient, LLMConfig } from "@/lib/scenario/llmClient";
import { evaluateLexicalMatch } from "@/lib/oral/processing";

export interface SandboxScenarioPreset {
  id: string;
  title: string;
  location: string;
  rolePartner: string;
  userRole: string;
  premise_de: string;
  premise_en: string;
  suggested_starters: string[];
  cefr_level: "A1" | "A2" | "B1" | "B2" | "C1";
  icon: string;
}

export interface SandboxTurn {
  id: string;
  speaker: "AI_AGENT" | "USER";
  text_de: string;
  text_l1?: string;
  timestamp: string;
  audio_url?: string | null;
  lexical_score?: number;
  grammar_errors?: Array<{
    error_type: string;
    incorrect_form: string;
    correct_form: string;
    explanation: string;
  }>;
  recast_correction?: string;
}

export interface SandboxSessionState {
  sessionId: string;
  preset: SandboxScenarioPreset;
  turns: SandboxTurn[];
  totalTurns: number;
}

export const PRECONFIGURED_SANDBOX_SCENARIOS: SandboxScenarioPreset[] = [
  {
    id: "munich_tech_interview",
    title: "Munich Tech Job Interview",
    location: "München (Bavaria)",
    rolePartner: "Dr. Weber (Head of AI Engineering)",
    userRole: "Senior Software Engineer Candidate",
    premise_de: "Du führst ein technisches Vorstellungsgespräch für eine Stelle als Senior Software Developer bei einem führenden Tech-Unternehmen in München.",
    premise_en: "You are in a technical job interview for a Senior Software Developer role at a leading tech firm in Munich, discussing Python, architectures, and sprint planning.",
    suggested_starters: [
      "Guten Tag, Herr Dr. Weber. Vielen Dank für die Einladung zum Vorstellungsgespräch.",
      "Ich habe mehr als fünf Jahre Erfahrung in der Softwarearchitektur und Python-Entwicklung.",
      "In meinem letzten Projekt haben wir die Simulations-Pipeline optimiert.",
    ],
    cefr_level: "B1",
    icon: "💼",
  },
  {
    id: "zurich_coffee_bar",
    title: "At the Zürich Coffee Bar",
    location: "Zürich (Switzerland)",
    rolePartner: "Barista Gian",
    userRole: "Customer",
    premise_de: "Du bestellst Spezialitäten und Gebäck in einem traditionellen Café am Paradeplatz in Zürich und sprichst über das Wetter und Wochenendpläne.",
    premise_en: "You are ordering Swiss coffee specialties (eine Schale, Gipfeli) at a café in Zürich and chatting about weekend plans.",
    suggested_starters: [
      "Grüezi! Ich hätte gerne eine Schale und ein frisches Gipfeli, bitte.",
      "Können Sie mir etwas Typisches aus der Region empfehlen?",
      "Wie viel kostet das zusammen?",
    ],
    cefr_level: "A2",
    icon: "☕",
  },
  {
    id: "berlin_apartment_viewing",
    title: "Renting an Apartment in Berlin",
    location: "Berlin-Mitte",
    rolePartner: "Frau Schmidt (Property Manager)",
    userRole: "Prospective Tenant",
    premise_de: "Du besichtigst eine Wohnung in Berlin-Mitte und fragst nach Mietvertrag, Nebenkosten, Kaution und Einzugstermin.",
    premise_en: "You are viewing an apartment in Berlin-Mitte, inquiring about the lease contract (Mietvertrag), utilities (Nebenkosten), and deposit (Kaution).",
    suggested_starters: [
      "Guten Tag! Die Wohnung gefällt mir sehr gut. Wie hoch sind die monatlichen Nebenkosten?",
      "Ab wann ist die Wohnung bezugsfrei?",
      "Welche Unterlagen benötigen Sie für die Bewerbung?",
    ],
    cefr_level: "A2",
    icon: "🔑",
  },
  {
    id: "vienna_research_colleague",
    title: "Vienna Research Colleague Discussion",
    location: "Wien (TU Wien)",
    rolePartner: "Florian (Research Colleague)",
    userRole: "Doctoral Researcher",
    premise_de: "Du diskutierst mathematische Modelle, Fehlergrenzen und Paper-Deadlines mit deinem Forschungskollegen an der TU Wien.",
    premise_en: "You are discussing mathematical simulation bounds, statistical errors, and paper submissions with your research colleague at TU Wien.",
    suggested_starters: [
      "Servus Florian! Hast du die neuen Simulationsergebnisse bereits gesehen?",
      "Wir müssen die Fehlergrenzen im mathematischen Modell noch einmal überprüfen.",
      "Wann ist die Deadline für die Konferenz-Einreichung?",
    ],
    cefr_level: "B2",
    icon: "🔬",
  },
];

export const SANDBOX_SYSTEM_PROMPT = `You are an immersive German conversational roleplay partner simulating authentic DACH scenarios.
Engage in natural, open-ended back-and-forth dialogue matched to the user's CEFR level.

SCENARIO PREMISE:
{{premise_de}}

ROLE PARTNER: {{rolePartner}}
USER ROLE: {{userRole}}
CEFR LEVEL: {{cefr_level}}

BEHAVIORAL INVARIANTS:
1. Respond in natural, authentic German as your persona (1-3 sentences per turn).
2. If the user makes a minor grammatical error (e.g. wrong gender, case, or Satzklammer), embed a gentle conversational recast in your reply without breaking character or saying "you made a mistake".
3. Keep the conversation moving with engaging questions or realistic responses.
4. Return a structured JSON object matching the schema below.

JSON SCHEMA:
{
  "response_de": "string (German response from partner)",
  "response_l1": "string (English translation)",
  "detected_errors": [
    {
      "error_type": "GENDER" | "CASE" | "CONJUGATION" | "WORD_ORDER" | "OMISSION",
      "incorrect_form": "string",
      "correct_form": "string",
      "explanation": "string"
    }
  ],
  "recast_text": "string or null"
}`;

export function buildSandboxFallback(
  preset: SandboxScenarioPreset,
  userUtterance: string
): { response_de: string; response_l1: string; recast_text?: string } {
  const u = userUtterance.toLowerCase();

  if (preset.id === "munich_tech_interview") {
    if (u.includes("erfahrung") || u.includes("projekt") || u.includes("python")) {
      return {
        response_de: "Sehr interessant! Wir setzen stark auf modulare Architekturen und Python. Wie gehen Sie mit Performance-Engpässen in der Pipeline um?",
        response_l1: "Very interesting! We rely heavily on modular architectures and Python. How do you handle performance bottlenecks in the pipeline?",
        recast_text: "Gute Formulierung! Dr. Weber fragt nach Ihren Lösungsansätzen.",
      };
    }
    return {
      response_de: "Willkommen bei uns in München! Erzählen Sie mir bitte kurz von Ihrem bisherigen Werdegang und Ihren technischen Schwerpunkten.",
      response_l1: "Welcome to our team in Munich! Please tell me briefly about your background and technical focus areas.",
    };
  }

  if (preset.id === "zurich_coffee_bar") {
    if (u.includes("schale") || u.includes("kaffee") || u.includes("gipfeli")) {
      return {
        response_de: "Sehr gerne! Eine Schale und ein frisches Buttergipfeli kommen sofort. Möchten Sie noch ein Glas Wasser dazu?",
        response_l1: "With pleasure! One café au lait and a fresh croissant coming right up. Would you also like a glass of water?",
        recast_text: "Perfekt bestellt auf Schweizerdeutsch!",
      };
    }
    return {
      response_de: "Grüezi mitenand! Was darf ich Ihnen heute Feines bringen?",
      response_l1: "Hello! What nice treat can I bring you today?",
    };
  }

  if (preset.id === "berlin_apartment_viewing") {
    return {
      response_de: "Guten Tag! Die Kaltmiete beträgt 850 Euro, plus 180 Euro Nebenkosten inklusive Heizung. Die Kaution liegt bei drei Monatskaltmieten.",
      response_l1: "Hello! The base rent is 850 Euros, plus 180 Euros utilities including heating. The deposit is three months base rent.",
      recast_text: "Klare Nachfrage zu den Mietkonditionen.",
    };
  }

  // Default Vienna / generic fallback
  return {
    response_de: "Servus! Ja, die Ergebnisse sehen vielversprechend aus, aber wir sollten die Konvergenzrate im Phasenraum noch genauer untersuchen.",
    response_l1: "Hello! Yes, the results look promising, but we should examine the phase space convergence rate more closely.",
  };
}

export async function processSandboxTurnAsync(
  preset: SandboxScenarioPreset,
  userUtterance: string,
  history: SandboxTurn[] = [],
  llmConfig?: LLMConfig
): Promise<{
  response_de: string;
  response_l1: string;
  detected_errors: Array<{ error_type: string; incorrect_form: string; correct_form: string; explanation: string }>;
  recast_text?: string;
  lexical_score: number;
}> {
  const lexicalMatch = evaluateLexicalMatch(userUtterance, preset.suggested_starters[0] || userUtterance);

  if (!llmConfig?.apiKey) {
    const fallback = buildSandboxFallback(preset, userUtterance);
    return {
      response_de: fallback.response_de,
      response_l1: fallback.response_l1,
      detected_errors: [],
      recast_text: fallback.recast_text,
      lexical_score: lexicalMatch.score,
    };
  }

  try {
    const client = new LLMClient(llmConfig);
    const prompt = `${SANDBOX_SYSTEM_PROMPT.replace("{{premise_de}}", preset.premise_de)
      .replace("{{rolePartner}}", preset.rolePartner)
      .replace("{{userRole}}", preset.userRole)
      .replace("{{cefr_level}}", preset.cefr_level)}

DIALOGUE HISTORY:
${history.map((t) => `${t.speaker === "USER" ? "User" : preset.rolePartner}: ${t.text_de}`).join("\n")}

USER SPOKEN UTTERANCE:
"${userUtterance}"

Evaluate and respond as ${preset.rolePartner} now in valid JSON format:`;

    const raw = await client.generateScenario(prompt);
    const cleaned = LLMClient.cleanJsonContent(raw);
    const parsed = JSON.parse(cleaned);

    if (parsed && typeof parsed === "object" && typeof parsed.response_de === "string") {
      return {
        response_de: parsed.response_de,
        response_l1: parsed.response_l1 || "",
        detected_errors: Array.isArray(parsed.detected_errors) ? parsed.detected_errors : [],
        recast_text: parsed.recast_text || undefined,
        lexical_score: lexicalMatch.score,
      };
    }
  } catch (err) {
    console.warn("LLM Sandbox call failed, using roleplay fallback:", err);
  }

  const fallback = buildSandboxFallback(preset, userUtterance);
  return {
    response_de: fallback.response_de,
    response_l1: fallback.response_l1,
    detected_errors: [],
    recast_text: fallback.recast_text,
    lexical_score: lexicalMatch.score,
  };
}
