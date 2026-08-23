import { DialogueTurn } from "@/lib/scenario/types";
import {
  CodeSwitchSegment,
  LexicalEvaluation,
  GrammarError,
  PronunciationEvaluation,
  OralPerformanceRecord,
} from "./types";

const KNOWN_ENGLISH_WORDS = new Set([
  "a", "about", "above", "across", "after", "again", "against", "all", "almost", "alone",
  "along", "already", "also", "always", "am", "among", "an", "and", "another", "any",
  "anybody", "anyone", "anything", "anywhere", "are", "aren't", "around", "as", "ask", "at",
  "back", "bad", "be", "because", "become", "been", "before", "began", "begin", "behind",
  "being", "below", "best", "better", "between", "big", "black", "blue", "body", "book",
  "both", "boy", "brother", "build", "building", "busy", "but", "buy", "bye", "by", "call",
  "can", "can't", "cannot", "car", "care", "cat", "check", "checked", "checking", "child",
  "children", "city", "clean", "clear", "clearly", "close", "code", "coding", "cold", "color",
  "come", "coming", "company", "complete", "computer", "compute", "computing", "could",
  "couldn't", "country", "course", "cut", "dad", "dark", "data", "database", "daughter", "day",
  "deal", "decide", "did", "didn't", "die", "different", "difficult", "dinner", "do", "does",
  "doesn't", "dog", "doing", "done", "don't", "door", "down", "draw", "drink", "drive",
  "during", "each", "early", "earth", "easy", "eat", "either", "else", "end", "engine",
  "english", "enough", "error", "even", "evening", "ever", "every", "everybody", "everyone",
  "everything", "everywhere", "example", "explain", "eye", "face", "fact", "fall", "family",
  "far", "fast", "father", "feel", "feeling", "few", "field", "fight", "figure", "find",
  "fine", "fire", "first", "five", "fly", "follow", "food", "foot", "for", "force", "foreign",
  "four", "free", "friend", "from", "front", "full", "game", "general", "get", "getting",
  "girl", "give", "giving", "go", "god", "going", "gone", "good", "got", "gotten", "great",
  "green", "ground", "group", "grow", "had", "half", "hand", "hang", "happen", "happened",
  "happy", "hard", "has", "hasn't", "have", "haven't", "having", "he", "he'd", "he'll",
  "he's", "head", "hear", "heard", "heart", "heavy", "held", "hello", "help", "helpful",
  "her", "here", "hers", "herself", "hi", "high", "him", "himself", "his", "history", "hold",
  "home", "hope", "hospital", "hot", "hotel", "hour", "house", "how", "however", "huge",
  "human", "hundred", "husband", "i", "i'd", "i'll", "i'm", "i've", "idea", "if", "important",
  "in", "inside", "instead", "into", "is", "isn't", "it", "it's", "its", "itself", "job",
  "join", "just", "keep", "key", "kid", "kill", "kind", "king", "knew", "know", "known",
  "land", "language", "large", "last", "late", "later", "laugh", "law", "lay", "lead",
  "learn", "learning", "least", "leave", "left", "less", "let", "letter", "level", "lie",
  "life", "light", "like", "line", "list", "listen", "little", "live", "living", "local",
  "long", "look", "looking", "lose", "lost", "lot", "love", "low", "machine", "main", "major",
  "make", "making", "man", "many", "map", "matter", "may", "maybe", "me", "mean", "measure",
  "meet", "member", "men", "might", "mind", "minute", "miss", "model", "modeling", "moment",
  "money", "month", "more", "morning", "most", "mother", "move", "much", "music", "must",
  "my", "myself", "name", "nation", "nature", "near", "need", "never", "new", "next",
  "nice", "night", "no", "nobody", "none", "noone", "nor", "north", "not", "note", "nothing",
  "notice", "now", "number", "occur", "off", "offer", "office", "officer", "often", "oh",
  "oil", "ok", "okay", "old", "on", "once", "one", "only", "onto", "open", "optimise",
  "optimize", "optimized", "optimizing", "or", "order", "other", "others", "our", "ours",
  "ourselves", "out", "outside", "over", "own", "page", "paper", "parent", "part", "party",
  "pass", "past", "pay", "people", "per", "perhaps", "person", "phone", "physics", "pick",
  "picture", "piece", "pipeline", "place", "plan", "play", "please", "point", "police",
  "poor", "position", "possible", "power", "practice", "prepare", "president", "pretty",
  "price", "probably", "problem", "process", "produce", "product", "program", "project",
  "public", "pull", "push", "put", "quantum", "question", "quick", "quickly", "quite", "race",
  "radio", "rain", "raise", "ran", "rate", "rather", "reach", "read", "reading", "ready",
  "real", "really", "reason", "receive", "recent", "red", "reduce", "remain", "remember",
  "report", "require", "research", "resource", "rest", "result", "results", "return", "right",
  "river", "road", "rock", "role", "room", "rule", "run", "running", "safe", "said", "same",
  "sat", "save", "saw", "say", "saying", "scene", "school", "science", "score", "sea",
  "search", "season", "seat", "second", "section", "see", "seem", "seemed", "seen", "self",
  "send", "sense", "sentence", "serve", "service", "set", "settle", "seven", "several",
  "shall", "she", "she'd", "she'll", "she's", "ship", "short", "should", "shouldn't", "show",
  "side", "sign", "simple", "simulate", "simulated", "simulating", "simulation", "since",
  "sing", "single", "sister", "sit", "site", "six", "size", "skill", "skin", "small",
  "social", "society", "software", "some", "somebody", "someone", "something", "sometimes",
  "somewhere", "son", "song", "soon", "sorry", "sound", "south", "space", "speak", "special",
  "speed", "spend", "spring", "staff", "stage", "stand", "star", "start", "started", "starting",
  "state", "statement", "station", "stay", "step", "still", "stock", "stop", "store", "story",
  "strategy", "street", "strong", "structure", "student", "study", "stuff", "style", "subject",
  "such", "suddenly", "suggest", "summer", "sun", "support", "sure", "system", "table", "take",
  "taking", "talk", "task", "tax", "teach", "teacher", "team", "tell", "telling", "ten",
  "term", "test", "testing", "than", "thank", "thanks", "that", "that's", "the", "their",
  "theirs", "them", "themselves", "then", "theory", "there", "there's", "these", "they",
  "they'd", "they'll", "they're", "they've", "thing", "things", "think", "thinking", "third",
  "this", "those", "though", "thought", "thousand", "three", "through", "throw", "thus",
  "time", "times", "to", "today", "together", "told", "tomorrow", "tonight", "too", "took",
  "top", "total", "tough", "toward", "towards", "town", "track", "trade", "train", "training",
  "travel", "treat", "tree", "true", "trust", "truth", "try", "trying", "turn", "turned",
  "twenty", "two", "type", "under", "understand", "unit", "until", "up", "upon", "us", "use",
  "used", "using", "usually", "value", "various", "very", "victim", "view", "village", "voice",
  "wait", "walk", "wall", "want", "wanted", "war", "warm", "was", "wasn't", "wash", "watch",
  "water", "wave", "way", "we", "we'd", "we'll", "we're", "we've", "weapon", "wear", "week",
  "weight", "welcome", "well", "went", "were", "weren't", "west", "what", "whatever", "what's",
  "when", "where", "whether", "which", "while", "white", "who", "whole", "whom", "whose",
  "why", "wide", "wife", "will", "win", "wind", "window", "wish", "with", "within", "without",
  "woman", "women", "wonder", "word", "work", "worker", "working", "world", "worry", "would",
  "wouldn't", "write", "writer", "writing", "written", "wrong", "yard", "yeah", "year", "yes",
  "yesterday", "yet", "you", "you'd", "you'll", "you're", "you've", "young", "your", "yours",
  "yourself", "yourselves"
]);

const GERMAN_COMMON_WORDS = new Set([
  "ich", "du", "er", "sie", "es", "wir", "ihr", "der", "die", "das", "den", "dem", "des",
  "ein", "eine", "einem", "einen", "einer", "eines", "kein", "keine", "keinem", "keinen",
  "auf", "in", "an", "mit", "für", "von", "zu", "bei", "nach", "vor", "aus", "über",
  "unter", "zwischen", "durch", "ohne", "gegen", "um", "seit", "ab", "gehen", "kommen",
  "haben", "sein", "werden", "können", "müssen", "sollen", "wollen", "mögen", "möchten",
  "gut", "schlecht", "ja", "nein", "bitte", "danke", "entschuldigung", "hallo", "tschüss",
  "guten", "morgen", "tag", "abend", "nacht", "woche", "monat", "jahr", "zeit", "heute",
  "gestern", "jetzt", "bald", "später", "früh", "spät", "hier", "dort", "wo", "warum",
  "wie", "was", "wer", "wann", "welche", "welcher", "welches", "viel", "wenig", "groß",
  "klein", "alt", "jung", "neu", "schön", "hässlich", "leicht", "schwer", "schnell",
  "langsam", "warm", "kalt", "hell", "dunkel", "oben", "unten", "links", "rechts",
  "vorn", "hinten", "innen", "außen", "alle", "viele", "einige", "keine", "beide",
  "mein", "meine", "meinen", "meinem", "dein", "deine", "sein", "seine", "ihr", "ihre",
  "unser", "unsere", "euer", "eure", "lese", "liest", "gelesen", "buch", "bücher",
  "bist", "ist", "sind", "war", "waren", "bereits", "schon", "sehr", "auch", "noch",
  "nur", "wieder", "immer", "oft", "nie", "etwas", "nichts", "alles", "fertig", "bereit",
  "prüfung", "geprüft", "prüfen", "simulation", "modell", "ergebnis", "optimieren", "optimiert",
  "gestartet", "starten", "funktion", "daten", "code", "programm", "aufgabe", "übung",
  "deutsch", "lernen", "lerne", "gelernt", "sprechen", "spreche", "gesprochen", "verstehen"
]);

function isEnglishToken(cleaned: string): boolean {
  if (GERMAN_COMMON_WORDS.has(cleaned)) return false;
  if (KNOWN_ENGLISH_WORDS.has(cleaned)) return true;

  // Morphological checks for regular English inflections:
  // -ing (e.g. read -> reading, check -> checking)
  if (cleaned.endsWith("ing") && cleaned.length > 4) {
    const stem = cleaned.slice(0, -3);
    if (KNOWN_ENGLISH_WORDS.has(stem) || KNOWN_ENGLISH_WORDS.has(`${stem}e`)) return true;
  }
  // -ed (e.g. check -> checked, start -> started)
  if (cleaned.endsWith("ed") && cleaned.length > 3) {
    const stem = cleaned.slice(0, -2);
    if (KNOWN_ENGLISH_WORDS.has(stem) || KNOWN_ENGLISH_WORDS.has(`${stem}e`)) return true;
  }
  // -ly (e.g. quick -> quickly)
  if (cleaned.endsWith("ly") && cleaned.length > 3) {
    const stem = cleaned.slice(0, -2);
    if (KNOWN_ENGLISH_WORDS.has(stem)) return true;
  }
  // -s / -es plurals (e.g. books, results, engines)
  if (cleaned.endsWith("s") && cleaned.length > 3) {
    const stem = cleaned.slice(0, -1);
    if (KNOWN_ENGLISH_WORDS.has(stem)) return true;
  }

  return false;
}

/**
 * Detects L1 (English) segments in a transcript.
 * Guards against classifying valid German words or words present in context target sentence.
 */
export function detectCodeSwitches(transcript: string, contextSentence?: string): string[] {
  const tokens = transcript.split(/\s+/).filter((t) => t.length > 0);
  const l1Segments: string[] = [];

  // Build context set from target sentence if available
  const contextWords = new Set(
    (contextSentence || "")
      .toLowerCase()
      .split(/\s+/)
      .map((w) => w.replace(/[^a-zäöüß]/g, ""))
      .filter((w) => w.length > 0)
  );

  for (const token of tokens) {
    const cleaned = token.replace(/[^a-zA-ZäöüÄÖÜß]/g, "").toLowerCase();
    if (cleaned.length === 0) continue;

    // If word has German specific characters (ä, ö, ü, ß), it's German
    if (/[äöüß]/.test(cleaned)) continue;

    // If word is explicitly present in the target German sentence, it's German
    if (contextWords.has(cleaned)) continue;

    if (isEnglishToken(cleaned)) {
      l1Segments.push(token);
    }
  }

  return l1Segments;
}

/**
 * Resolves an L1 segment to a German equivalent.
 * In production, this calls the LLM. Here we provide a comprehensive fallback dictionary.
 */
export function resolveCodeSwitch(l1Segment: string, contextSentence: string): string {
  const lower = l1Segment.replace(/[^a-zA-Z]/g, "").toLowerCase();
  const dictionary: Record<string, string> = {
    the: "",
    a: "",
    an: "",
    is: "ist",
    are: "sind",
    was: "war",
    were: "waren",
    have: "habe",
    has: "hat",
    had: "hatte",
    do: "",
    does: "",
    did: "tat",
    will: "werden",
    would: "würde",
    can: "kann",
    could: "könnte",
    should: "sollte",
    may: "darf",
    might: "könnte",
    must: "muss",
    i: "ich",
    you: "du",
    he: "er",
    she: "sie",
    it: "es",
    we: "wir",
    they: "sie",
    me: "mich",
    him: "ihn",
    her: "sie",
    us: "uns",
    them: "sie",
    my: "mein",
    your: "dein",
    his: "sein",
    our: "unser",
    their: "ihr",
    good: "gut",
    bad: "schlecht",
    yes: "ja",
    no: "nein",
    please: "bitte",
    thank: "danke",
    thanks: "danke",
    sorry: "entschuldigung",
    hello: "hallo",
    hi: "hallo",
    bye: "tschüss",
    book: "Buch",
    books: "Bücher",
    dog: "Hund",
    cat: "Katze",
    house: "Haus",
    tree: "Baum",
    water: "Wasser",
    food: "Essen",
    time: "Zeit",
    day: "Tag",
    night: "Nacht",
    morning: "Morgen",
    evening: "Abend",
    today: "heute",
    tomorrow: "morgen",
    yesterday: "gestern",
    now: "jetzt",
    later: "später",
    here: "hier",
    there: "dort",
    where: "wo",
    why: "warum",
    how: "wie",
    what: "was",
    who: "wer",
    when: "wann",
    big: "groß",
    small: "klein",
    old: "alt",
    young: "jung",
    new: "neu",
    beautiful: "schön",
    ugly: "hässlich",
    easy: "leicht",
    difficult: "schwer",
    fast: "schnell",
    slow: "langsam",
    warm: "warm",
    cold: "kalt",
    light: "hell",
    dark: "dunkel",
    up: "auf",
    down: "ab",
    left: "links",
    right: "rechts",
    front: "vorn",
    back: "hinten",
    inside: "innen",
    outside: "außen",
    all: "alle",
    many: "viele",
    some: "einige",
    none: "keine",
    both: "beide",
    result: "Ergebnis",
    results: "Ergebnisse",
    check: "prüfen",
    checked: "geprüft",
    simulation: "Simulation",
    model: "Modell",
    started: "gestartet",
    optimize: "optimieren",
    optimized: "optimiert",
    learning: "lernen",
    learn: "lernen",
    read: "lesen",
    reading: "lesen",
    understand: "verstehen",
    ready: "bereit",
    done: "fertig",
  };

  const resolved = dictionary[lower];
  if (resolved !== undefined) return resolved;

  // Fallback: return the segment capitalized to simulate "we tried"
  return l1Segment.charAt(0).toUpperCase() + l1Segment.slice(1);
}

/**
 * Evaluates lexical match between transcript and target using token overlap.
 * Returns a 0.0-1.0 score plus matched/missing word lists.
 */
export function evaluateLexicalMatch(transcript: string, targetText: string): LexicalEvaluation {
  const transcriptTokens = new Set(
    transcript.toLowerCase().split(/\s+/).filter((w) => w.length > 0).map((w) => w.replace(/[^a-zäöüß]/g, ""))
  );
  const targetTokens = targetText.toLowerCase().split(/\s+/).filter((w) => w.length > 0);

  const matchedWords: string[] = [];
  const missingWords: string[] = [];

  for (const targetWord of targetTokens) {
    const cleaned = targetWord.replace(/[^a-zäöüß]/g, "");
    if (transcriptTokens.has(cleaned)) {
      matchedWords.push(targetWord);
    } else {
      missingWords.push(targetWord);
    }
  }

  const score = targetTokens.length > 0 ? matchedWords.length / targetTokens.length : 0;
  return { score, matched_words: matchedWords, missing_words: missingWords };
}

/**
 * Evaluates grammar by comparing transcript against target sentence.
 * Pure fallback: detects missing words and word-order mismatches.
 * Production would call LLM for structured error detection.
 */
export function evaluateGrammar(transcript: string, targetTurn: DialogueTurn): GrammarError[] {
  const errors: GrammarError[] = [];
  const transcriptTokens = transcript.split(/\s+/).filter((w) => w.length > 0);
  const targetTokens = targetTurn.text_de.split(/\s+/).filter((w) => w.length > 0);

  // Simple omission detection
  if (transcriptTokens.length < targetTokens.length) {
    errors.push({
      error_type: "OMISSION",
      incorrect_form: transcript,
      correct_form: targetTurn.text_de,
      concept_id: "",
      severity: "MODERATE",
    });
  }

  // Simple word-order check: compare token sequences
  const normalizedTranscript = transcriptTokens.map((t) => t.replace(/[^a-zäöüß]/g, "").toLowerCase());
  const normalizedTarget = targetTokens.map((t) => t.replace(/[^a-zäöüß]/g, "").toLowerCase());
  if (normalizedTranscript.length === normalizedTarget.length) {
    const mismatches = normalizedTranscript.filter((token, i) => token !== normalizedTarget[i]);
    if (mismatches.length > 0) {
      errors.push({
        error_type: "WORD_ORDER",
        incorrect_form: transcript,
        correct_form: targetTurn.text_de,
        concept_id: "",
        severity: "CRITICAL",
      });
    }
  }

  return errors;
}

/**
 * Pronunciation evaluation.
 * Pure fallback: returns a default score with no problem phonemes.
 * Production would call a pronunciation API.
 */
export function evaluatePronunciation(_audioInput: unknown, referenceText: string): PronunciationEvaluation {
  return {
    score: 0.9,
    problem_phonemes: [],
  };
}

import { buildGrammarErrorDetectionPrompt, parseGrammarErrorsResponse } from "@/lib/prompts/grammarErrorDetection";
import { LLMClient, LLMConfig } from "@/lib/scenario/llmClient";

/**
 * Async LLM-backed grammar evaluation.
 * Calls Gemini/DeepSeek using grammar_error_detection_v1 template when configured,
 * and falls back to deterministic rule-based grammar evaluation with an explicit indicator.
 */
export async function evaluateGrammarWithLLM(
  transcript: string,
  targetTurn: DialogueTurn,
  llmConfig?: LLMConfig
): Promise<{ errors: GrammarError[]; isLlmGenerated: boolean }> {
  if (llmConfig?.apiKey) {
    try {
      const concepts = (targetTurn.annotated_parts || []).map((p) => p.grammatical_role);
      const prompt = buildGrammarErrorDetectionPrompt({
        user_utterance: transcript,
        target_sentence: targetTurn.text_de,
        target_grammar_concept_labels: concepts,
      });

      const client = new LLMClient(llmConfig);
      const rawOutput = await client.generateScenario(prompt);
      const parsedErrors = parseGrammarErrorsResponse(rawOutput);

      return { errors: parsedErrors, isLlmGenerated: true };
    } catch (err) {
      console.warn("LLM grammar detection failed, falling back to default rule-based check:", err);
    }
  }

  return { errors: evaluateGrammar(transcript, targetTurn), isLlmGenerated: false };
}

/**
 * Full oral processing pipeline (synchronous fallback).
 */
export function processOralOutput(transcript: string, targetTurn: DialogueTurn): {
  lexical: LexicalEvaluation;
  grammar_errors: GrammarError[];
  pronunciation: PronunciationEvaluation;
  l1_insertions: string[];
  code_switches: CodeSwitchSegment[];
  is_llm_evaluated?: boolean;
} {
  const l1Insertions = detectCodeSwitches(transcript, targetTurn.text_de);
  const codeSwitches: CodeSwitchSegment[] = l1Insertions.map((l1) => ({
    l1_segment: l1,
    german_equivalent: resolveCodeSwitch(l1, targetTurn.text_de),
    context_sentence: targetTurn.text_de,
  }));

  let normalizedTranscript = transcript;
  for (const cs of codeSwitches) {
    if (!cs.l1_segment) continue;
    const escaped = cs.l1_segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
    normalizedTranscript = normalizedTranscript.replace(regex, cs.german_equivalent);
  }

  const lexical = evaluateLexicalMatch(normalizedTranscript, targetTurn.text_de);
  const grammarErrors = evaluateGrammar(normalizedTranscript, targetTurn);
  const pronunciation = evaluatePronunciation(null, targetTurn.text_de);

  return {
    lexical,
    grammar_errors: grammarErrors,
    pronunciation,
    l1_insertions: l1Insertions,
    code_switches: codeSwitches,
    is_llm_evaluated: false,
  };
}

/**
 * Async oral processing pipeline with optional live LLM grammar detection.
 */
export async function processOralOutputAsync(
  transcript: string,
  targetTurn: DialogueTurn,
  llmConfig?: LLMConfig
): Promise<{
  lexical: LexicalEvaluation;
  grammar_errors: GrammarError[];
  pronunciation: PronunciationEvaluation;
  l1_insertions: string[];
  code_switches: CodeSwitchSegment[];
  is_llm_evaluated: boolean;
}> {
  const l1Insertions = detectCodeSwitches(transcript, targetTurn.text_de);
  const codeSwitches: CodeSwitchSegment[] = l1Insertions.map((l1) => ({
    l1_segment: l1,
    german_equivalent: resolveCodeSwitch(l1, targetTurn.text_de),
    context_sentence: targetTurn.text_de,
  }));

  let normalizedTranscript = transcript;
  for (const cs of codeSwitches) {
    if (!cs.l1_segment) continue;
    const escaped = cs.l1_segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
    normalizedTranscript = normalizedTranscript.replace(regex, cs.german_equivalent);
  }

  const lexical = evaluateLexicalMatch(normalizedTranscript, targetTurn.text_de);
  const { errors: grammarErrors, isLlmGenerated } = await evaluateGrammarWithLLM(
    normalizedTranscript,
    targetTurn,
    llmConfig
  );
  const pronunciation = evaluatePronunciation(null, targetTurn.text_de);

  return {
    lexical,
    grammar_errors: grammarErrors,
    pronunciation,
    l1_insertions: l1Insertions,
    code_switches: codeSwitches,
    is_llm_evaluated: isLlmGenerated,
  };
}

/**
 * Builds the oral performance record from processing results.
 */
export function buildOralPerformanceRecord(
  responseLatencyMs: number,
  processingResult: ReturnType<typeof processOralOutput>,
  completionMethod: "ORAL" | "STT" | "WORD_CARD" | "SKIPPED" = "ORAL"
): OralPerformanceRecord {
  return {
    response_latency_ms: responseLatencyMs,
    lexical_score: processingResult.lexical.score,
    grammar_errors: processingResult.grammar_errors,
    pronunciation_score: processingResult.pronunciation,
    l1_insertions: processingResult.l1_insertions,
    completion_method: completionMethod,
  };
}