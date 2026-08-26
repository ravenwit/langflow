/**
 * Mathematical Spaced Repetition Engine (FSRS / SM-2)
 * All mathematical formulations adhere to strict boundary invariants and zero-division protection.
 */

import { ReviewGradeInput, ReviewGradeResult, FlashcardGrade } from "./types";

/**
 * 1. Ebbinghaus / FSRS Forgetting Curve Retrievability:
 * R(t) = exp(-t / S)
 * @param elapsedDays Elapsed time in days since last active recall (t >= 0)
 * @param stabilityDays Memory stability index in days (S >= 1.0)
 * @returns Retrievability probability strictly in (0.0, 1.0]
 */
export function calculateRetrievability(elapsedDays: number, stabilityDays: number): number {
  if (isNaN(elapsedDays) || elapsedDays <= 0) {
    return 1.0;
  }
  const s = Math.max(1.0, isNaN(stabilityDays) ? 1.0 : stabilityDays);
  const retrievability = Math.exp(-elapsedDays / s);
  // Mathematical invariant: R(t) in [0.0001, 1.0]
  return Math.max(0.0001, Math.min(1.0, Number(retrievability.toFixed(4))));
}

/**
 * 2. Modified FSRS / SM-2 Spaced Repetition Progression
 * Updates Ease Factor (EF), Interval (I), and Stability (S).
 */
export function computeNextReview(input: ReviewGradeInput): ReviewGradeResult {
  const q = input.grade;
  const currentEf = Math.max(1.3, isNaN(input.currentEaseFactor) ? 2.5 : input.currentEaseFactor);
  const currentI = Math.max(1, isNaN(input.currentIntervalDays) ? 1 : input.currentIntervalDays);
  const currentS = Math.max(1.0, isNaN(input.currentStability) ? 1.0 : input.currentStability);
  const totalReviews = Math.max(0, isNaN(input.totalReviews) ? 0 : input.totalReviews);
  const consecutiveCorrect = Math.max(0, isNaN(input.consecutiveCorrect) ? 0 : input.consecutiveCorrect);

  // Delta EF = 0.1 - (4 - q) * (0.08 + (4 - q) * 0.02)
  const efDelta = 0.1 - (4 - q) * (0.08 + (4 - q) * 0.02);
  const nextEaseFactor = Math.max(1.3, Number((currentEf + efDelta).toFixed(2)));

  let nextIntervalDays = 1;
  let nextStability = currentS;
  let nextConsecutiveCorrect = consecutiveCorrect;

  switch (q) {
    case 1: // Again (Reset)
      nextIntervalDays = 1;
      nextStability = Math.max(1.0, Number((currentS * 0.5).toFixed(2)));
      nextConsecutiveCorrect = 0;
      break;

    case 2: // Hard
      nextIntervalDays = Math.max(1, Math.round(currentI * 1.2));
      nextStability = Math.max(1.0, Number((currentS * 0.9).toFixed(2)));
      nextConsecutiveCorrect = nextConsecutiveCorrect + 1;
      break;

    case 3: // Good
      nextIntervalDays = Math.max(1, Math.round(currentI * nextEaseFactor));
      nextStability = Math.max(1.0, Number((currentS * (1 + nextEaseFactor * 0.2)).toFixed(2)));
      nextConsecutiveCorrect = nextConsecutiveCorrect + 1;
      break;

    case 4: // Easy
      nextIntervalDays = Math.max(1, Math.round(currentI * nextEaseFactor * 1.3));
      nextStability = Math.max(1.0, Number((currentS * (1 + nextEaseFactor * 0.35)).toFixed(2)));
      nextConsecutiveCorrect = nextConsecutiveCorrect + 1;
      break;
  }

  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + nextIntervalDays);

  return {
    nextStability,
    nextEaseFactor,
    nextIntervalDays,
    nextReviewDueAt: dueDate.toISOString(),
    consecutiveCorrect: nextConsecutiveCorrect,
    totalReviews: totalReviews + 1,
    retrievability: 1.0,
  };
}

/**
 * 3. Continuous Mastery Score Update (M)
 * M_{t+1} = min(1.0, max(0.0, M_t + eta * (turn_score - 0.5)))
 * @param currentScore Current mastery score in [0.0, 1.0]
 * @param turnScore Performance in [0.0, 1.0]
 * @param eta Learning rate, default 0.15
 */
export function updateMasteryScore(currentScore: number, turnScore: number, eta = 0.15): number {
  const m = isNaN(currentScore) ? 0.0 : Math.max(0.0, Math.min(1.0, currentScore));
  const ts = isNaN(turnScore) ? 0.5 : Math.max(0.0, Math.min(1.0, turnScore));
  const updated = m + eta * (ts - 0.5);
  return Math.max(0.0, Math.min(1.0, Number(updated.toFixed(4))));
}

/**
 * 4. Grammar Strength Radar Area Metric
 * Area = (sqrt(3) / 4) * sum_{i=1}^6 (r_i * r_{i+1}) with r_7 = r_1
 * @param axes Array of 6 normalized ratings in [0.0, 1.0]
 */
export function computeRadarArea(axes: number[]): number {
  if (!axes || axes.length < 6) return 0.0;
  const clamped = axes.slice(0, 6).map((r) => (isNaN(r) ? 0.0 : Math.max(0.0, Math.min(1.0, r))));
  
  let crossSum = 0;
  for (let i = 0; i < 6; i++) {
    const nextIdx = (i + 1) % 6;
    crossSum += clamped[i] * clamped[nextIdx];
  }
  
  const area = (Math.sqrt(3) / 4) * crossSum;
  return Number(area.toFixed(4));
}

/**
 * 5. Composite Cognitive Load Index (L)
 * L = min(1.0, max(0.0, w1*(tau/tau_max) + w2*(1-Score_lex) + w3*(N_err/N_target) + w4*CodeSwitchPenalty))
 * Weights: w = [0.35, 0.25, 0.25, 0.15]
 */
export function computeCognitiveLoadIndex(
  latencyMs: number,
  maxLatencyMs: number = 5000,
  lexicalScore: number = 1.0,
  errorCount: number = 0,
  targetCount: number = 5,
  codeSwitchPenalty: number = 0.0
): number {
  const safeLatency = Math.max(0, isNaN(latencyMs) ? 2500 : latencyMs);
  const safeMaxLatency = Math.max(1000, isNaN(maxLatencyMs) ? 5000 : maxLatencyMs);
  const normalizedLatency = Math.min(1.0, safeLatency / safeMaxLatency);

  const safeLex = Math.max(0.0, Math.min(1.0, isNaN(lexicalScore) ? 1.0 : lexicalScore));
  const lexDeficit = 1.0 - safeLex;

  const safeErrors = Math.max(0, isNaN(errorCount) ? 0 : errorCount);
  const safeTarget = Math.max(1, isNaN(targetCount) ? 5 : targetCount);
  const errorRate = Math.min(1.0, safeErrors / safeTarget);

  const safePenalty = Math.max(0.0, Math.min(1.0, isNaN(codeSwitchPenalty) ? 0.0 : codeSwitchPenalty));

  const composite =
    0.35 * normalizedLatency +
    0.25 * lexDeficit +
    0.25 * errorRate +
    0.15 * safePenalty;

  return Math.max(0.0, Math.min(1.0, Number(composite.toFixed(4))));
}

/**
 * 6. Core 6-Dimensional German Morphosyntactic Grammar Architecture
 */
export const DEFAULT_GRAMMAR_DIMENSIONS: import("./types").GrammarDimension[] = [
  { id: "cases", name: "Cases (Akk / Dat)", score: 0.78, description: "Direct & Indirect object declensions" },
  { id: "satzklammer", name: "Satzklammer (V2)", score: 0.85, description: "Position 2 verb & bracket closure" },
  { id: "wechselprep", name: "Wechselpräpositionen", score: 0.62, description: "Two-way prepositions (Wohin vs. Wo)" },
  { id: "adj_declension", name: "Adjective Endings", score: 0.54, description: "Definite & Indefinite declension tables" },
  { id: "verb_tenses", name: "Perfekt & Modals", score: 0.90, description: "Auxiliary verbs (haben/sein) + Partizip II" },
  { id: "subordinate", name: "Subordinate (weil/dass)", score: 0.68, description: "Verb-final word order in Nebensätze" },
];

/**
 * Derives prioritized weakness concepts sorted by lowest mastery score (highest diagnostic error rate).
 */
export function derivePrioritizedWeaknesses(
  dimensions: import("./types").GrammarDimension[]
): import("./types").WeaknessConcept[] {
  const weak = dimensions
    .filter((d) => d.score < 0.80)
    .sort((a, b) => a.score - b.score);

  return (weak.length > 0 ? weak : dimensions.slice(0, 3)).map((d) => {
    const errorRate = Number((Math.max(0.05, 1.0 - d.score)).toFixed(2));
    return {
      id: d.id,
      label: `${d.name}: ${d.description}`,
      errorRate,
      category: d.id.toUpperCase(),
      lastPracticed: d.score < 0.60 ? "High Priority" : "Recently Practiced",
    };
  });
}

/**
 * 7. Default Seed Flashcards with Exact Spaced Repetition Stability Invariants
 */
export const DEFAULT_FLASHCARDS: import("./types").FlashcardItem[] = [
  {
    id: "fc-1",
    word_de: "das Modell",
    lemma_de: "Modell",
    gender: "NEUT",
    part_of_speech: "Noun (Neuter)",
    meaning_l1: "the model / theoretical formulation",
    sample_sentence_de: "Ich habe das Modell heute optimiert.",
    sample_sentence_l1: "I optimized the model today.",
    rule_explanation: "Neuter noun with definite article 'das'. Takes '-s' in Genitive singular.",
    cefr_level: "A2",
    stability: 4.5,
    ease_factor: 2.5,
    interval_days: 4,
    consecutive_correct: 2,
    total_reviews: 3,
    retrievability: 0.80, // R(1) = exp(-1/4.5) = 0.8007 -> Due (<0.85)
    last_reviewed_at: new Date(Date.now() - 86400000).toISOString(),
    next_review_due_at: new Date().toISOString(),
  },
  {
    id: "fc-2",
    word_de: "die Simulation",
    lemma_de: "Simulation",
    gender: "FEM",
    part_of_speech: "Noun (Feminine)",
    meaning_l1: "the simulation",
    sample_sentence_de: "Die Simulation läuft seit zwei Stunden.",
    sample_sentence_l1: "The simulation has been running for two hours.",
    rule_explanation: "Nouns ending in '-tion' are always feminine and take plural suffix '-en'.",
    cefr_level: "A2",
    stability: 3.2,
    ease_factor: 2.4,
    interval_days: 3,
    consecutive_correct: 1,
    total_reviews: 2,
    retrievability: 0.54, // R(2) = exp(-2/3.2) = 0.5353 -> Due (<0.85)
    last_reviewed_at: new Date(Date.now() - 172800000).toISOString(),
    next_review_due_at: new Date().toISOString(),
  },
  {
    id: "fc-3",
    word_de: "das Ergebnis",
    lemma_de: "Ergebnis",
    gender: "NEUT",
    part_of_speech: "Noun (Neuter)",
    meaning_l1: "the result / outcome",
    sample_sentence_de: "Wir haben das Ergebnis sorgfältig geprüft.",
    sample_sentence_l1: "We verified the result carefully.",
    rule_explanation: "Nouns ending in '-nis' are predominantly neuter and double 's' in plural: 'die Ergebnisse'.",
    cefr_level: "A2",
    stability: 6.0,
    ease_factor: 2.6,
    interval_days: 6,
    consecutive_correct: 3,
    total_reviews: 4,
    retrievability: 0.92, // R(0.5) = exp(-0.5/6) = 0.9200 -> Mastered (>=0.85)
    last_reviewed_at: new Date(Date.now() - 43200000).toISOString(),
    next_review_due_at: new Date(Date.now() + 172800000).toISOString(),
  },
  {
    id: "fc-4",
    word_de: "optimieren",
    lemma_de: "optimieren",
    part_of_speech: "Verb (Weak)",
    meaning_l1: "to optimize / streamline",
    sample_sentence_de: "Wir müssen den Algorithmus optimieren.",
    sample_sentence_l1: "We need to optimize the algorithm.",
    rule_explanation: "Verbs ending in '-ieren' do not take the 'ge-' prefix in Partizip II (hat optimiert).",
    cefr_level: "B1",
    stability: 2.0,
    ease_factor: 2.3,
    interval_days: 2,
    consecutive_correct: 0,
    total_reviews: 1,
    retrievability: 0.61, // R(1) = exp(-1/2) = 0.6065 -> Due (<0.85)
    last_reviewed_at: new Date(Date.now() - 86400000).toISOString(),
    next_review_due_at: new Date().toISOString(),
  },
  {
    id: "fc-5",
    word_de: "der Mietvertrag",
    lemma_de: "Mietvertrag",
    gender: "MASC",
    part_of_speech: "Compound Noun (Masculine)",
    meaning_l1: "rental lease / tenancy agreement",
    sample_sentence_de: "Der Vermieter hat den Mietvertrag unterschrieben.",
    sample_sentence_l1: "The landlord signed the rental lease.",
    rule_explanation: "Compound noun (die Miete + der Vertrag). Gender is always dictated by the final noun (der Vertrag).",
    cefr_level: "B1",
    stability: 1.5,
    ease_factor: 2.2,
    interval_days: 1,
    consecutive_correct: 0,
    total_reviews: 1,
    retrievability: 0.51, // R(1) = exp(-1/1.5) = 0.5134 -> Due (<0.85)
    last_reviewed_at: new Date(Date.now() - 86400000).toISOString(),
    next_review_due_at: new Date().toISOString(),
  },
];
