/**
 * Flashcard & Spaced Repetition Types (Phase 1 & Phase 4)
 * Mathematical Spaced Repetition (FSRS / SM-2) Model.
 */

export type FlashcardGrade = 1 | 2 | 3 | 4; // 1: Again, 2: Hard, 3: Good, 4: Easy

export interface ReviewGradeInput {
  grade: FlashcardGrade;
  currentStability: number; // S in days (>= 1.0)
  currentEaseFactor: number; // EF (>= 1.3)
  currentIntervalDays: number; // I in days (>= 1)
  totalReviews: number;
  consecutiveCorrect: number;
}

export interface ReviewGradeResult {
  nextStability: number;
  nextEaseFactor: number;
  nextIntervalDays: number;
  nextReviewDueAt: string;
  consecutiveCorrect: number;
  totalReviews: number;
  retrievability: number;
}

export interface FlashcardItem {
  id: string;
  word_de: string;
  lemma_de: string;
  gender?: "MASC" | "FEM" | "NEUT" | "PL";
  part_of_speech: string;
  meaning_l1: string;
  sample_sentence_de: string;
  sample_sentence_l1: string;
  rule_explanation: string;
  cefr_level: "A1" | "A2" | "B1" | "B2" | "C1";
  stability: number; // in days
  ease_factor: number;
  interval_days: number;
  consecutive_correct: number;
  total_reviews: number;
  retrievability: number;
  last_reviewed_at: string | null;
  next_review_due_at: string;
}

export interface VisualGrammarCard {
  id: string;
  title: string;
  category: "CASE" | "WORD_ORDER" | "PREPOSITION" | "CONJUGATION" | "ADJECTIVE_DECLENSION" | "SUBORDINATE_CLAUSE";
  cefr_level: "A1" | "A2" | "B1" | "B2";
  summary: string;
  diagram_type: "TWO_WAY_PREP" | "SATZKLAMMER_BRACKET" | "DECLENSION_MATRIX" | "ADJECTIVE_ENDINGS" | "VERB_POSITION_V2";
  key_rules: string[];
  examples: Array<{ de: string; en: string; highlight: string }>;
}

export interface GrammarDimension {
  id: string;
  name: string;
  score: number; // 0.0 to 1.0
  description: string;
}

export interface WeaknessConcept {
  id: string;
  label: string;
  errorRate: number; // 0.0 to 1.0
  category: string;
  lastPracticed: string;
}
