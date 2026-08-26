"use client";

import React, { useState } from "react";
import { computeNextReview, calculateRetrievability, DEFAULT_FLASHCARDS } from "@/lib/flashcards/scheduler";
import type { FlashcardItem, VisualGrammarCard, FlashcardGrade } from "@/lib/flashcards/types";

interface FlashcardBankProps {
  initialCards?: FlashcardItem[];
  onBackToHub: () => void;
  onUpdateCard?: (card: FlashcardItem) => void;
}

const VISUAL_GRAMMAR_CARDS: VisualGrammarCard[] = [
  {
    id: "vg-1",
    title: "Wechselpräpositionen (2-Way Prepositions)",
    category: "PREPOSITION",
    cefr_level: "A2",
    summary: "9 prepositions govern Akkusativ when indicating movement towards a destination (Wohin?), and Dativ when describing stationary location (Wo?).",
    diagram_type: "TWO_WAY_PREP",
    key_rules: [
      "Dynamic Action (Wohin? Destination) ➔ Akkusativ (den / die / das / die)",
      "Static Location (Wo? Position) ➔ Dativ (dem / der / dem / den + n)",
      "The 9 Prepositions: an, auf, hinter, in, neben, über, unter, vor, zwischen",
    ],
    examples: [
      {
        de: "Ich lege das Buch auf den Tisch.",
        en: "I put the book onto the table (Wohin? ➔ Akkusativ).",
        highlight: "auf den Tisch",
      },
      {
        de: "Das Buch liegt auf dem Tisch.",
        en: "The book is lying on the table (Wo? ➔ Dativ).",
        highlight: "auf dem Tisch",
      },
    ],
  },
  {
    id: "vg-2",
    title: "Satzklammer & Verb-Second (V2) Architecture",
    category: "WORD_ORDER",
    cefr_level: "A1",
    summary: "In German main clauses, the finite verb occupies Position 2, while non-finite verb parts (prefixes, infinitives, participles) form the right bracket at the very end.",
    diagram_type: "SATZKLAMMER_BRACKET",
    key_rules: [
      "Position 1: Subject, Adverb, or Object (Topicalized)",
      "Position 2: Conjugated Finite Verb (Linke Satzklammer)",
      "Mittelfeld: Direct/Indirect objects, pronouns, adverbs (TEKAMOLO order)",
      "Rechte Satzklammer: Partizip II, Infinitive, or Separable Verb Prefix",
    ],
    examples: [
      {
        de: "Gestern [habe] ich das Modell sorgfältig [optimiert].",
        en: "Yesterday I carefully optimized the model.",
        highlight: "habe ... optimiert",
      },
    ],
  },
  {
    id: "vg-3",
    title: "Definite Article Declension Matrix",
    category: "CASE",
    cefr_level: "A2",
    summary: "Full matrix of German definite articles across Nominativ, Akkusativ, Dativ, and Genitiv.",
    diagram_type: "DECLENSION_MATRIX",
    key_rules: [
      "Nominativ (Subject): der (M), die (F), das (N), die (Pl)",
      "Akkusativ (Direct Object): den (M), die (F), das (N), die (Pl)",
      "Dativ (Indirect Object): dem (M), der (F), dem (N), den + n (Pl)",
      "Genitiv (Possession): des + s (M), der (F), des + s (N), der (Pl)",
    ],
    examples: [
      {
        de: "Der Kollege (Nom) gibt dem Forscher (Dat) den Bericht (Akk).",
        en: "The colleague gives the report to the researcher.",
        highlight: "Der ... dem ... den",
      },
    ],
  },
  {
    id: "vg-4",
    title: "Subordinate Clauses (Nebensätze: weil, dass, wenn)",
    category: "SUBORDINATE_CLAUSE",
    cefr_level: "A2",
    summary: "Subordinating conjunctions trigger the verb-final rule: the conjugated finite verb moves to the absolute end of the clause.",
    diagram_type: "VERB_POSITION_V2",
    key_rules: [
      "Subordinating Conjunctions: weil (because), dass (that), wenn (if/when), obwohl (although)",
      "Main Clause: Standard V2 order",
      "Subordinate Clause: Conjunction + Subject + ... + Finite Verb [AT THE VERY END]",
    ],
    examples: [
      {
        de: "Ich freue mich, weil wir das Ziel erreicht [haben].",
        en: "I am happy because we have reached the goal.",
        highlight: "weil ... erreicht haben",
      },
    ],
  },
];

export function FlashcardBank({
  initialCards = DEFAULT_FLASHCARDS,
  onBackToHub,
  onUpdateCard,
}: FlashcardBankProps) {
  const [activeTab, setActiveTab] = useState<"REVIEW" | "LEXICON" | "GRAMMAR_RULES">("REVIEW");
  const [cards, setCards] = useState<FlashcardItem[]>(initialCards);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Search and filter state for Lexicon Directory
  const [searchQuery, setSearchQuery] = useState("");
  const [genderFilter, setGenderFilter] = useState<"ALL" | "MASC" | "FEM" | "NEUT" | "OTHER">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "DUE" | "MASTERED" | "LEARNING">("ALL");
  const [cefrFilter, setCefrFilter] = useState<"ALL" | "A1" | "A2" | "B1" | "B2" | "C1">("ALL");

  React.useEffect(() => {
    if (initialCards && initialCards.length > 0) {
      setCards(initialCards);
    }
  }, [initialCards]);

  const currentCard = cards[currentIndex] || cards[0];

  const handleFlip = () => {
    setIsFlipped(!isFlipped);
  };

  const handleSpeak = (text: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "de-DE";
      utterance.rate = 0.85;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    }
  };

  const isDue = (c: FlashcardItem) => {
    if (c.last_reviewed_at) {
      const elapsedDays = (Date.now() - new Date(c.last_reviewed_at).getTime()) / 86400000;
      const currentR = calculateRetrievability(elapsedDays, c.stability);
      if (currentR < 0.85) return true;
    }
    return new Date(c.next_review_due_at).getTime() <= Date.now();
  };

  const handleGrade = (grade: FlashcardGrade) => {
    if (!currentCard) return;

    const result = computeNextReview({
      grade,
      currentStability: currentCard.stability,
      currentEaseFactor: currentCard.ease_factor,
      currentIntervalDays: currentCard.interval_days,
      totalReviews: currentCard.total_reviews,
      consecutiveCorrect: currentCard.consecutive_correct,
    });

    const updatedCard: FlashcardItem = {
      ...currentCard,
      stability: result.nextStability,
      ease_factor: result.nextEaseFactor,
      interval_days: result.nextIntervalDays,
      consecutive_correct: result.consecutiveCorrect,
      total_reviews: result.totalReviews,
      retrievability: 1.0,
      last_reviewed_at: new Date().toISOString(),
      next_review_due_at: result.nextReviewDueAt,
    };

    const updatedCards = [...cards];
    updatedCards[currentIndex] = updatedCard;
    setCards(updatedCards);

    if (onUpdateCard) {
      onUpdateCard(updatedCard);
    }

    // Move to next card
    setIsFlipped(false);
    if (currentIndex < cards.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setCurrentIndex(0);
    }
  };

  const handleJumpToCard = (cardId: string) => {
    const targetIdx = cards.findIndex((c) => c.id === cardId);
    if (targetIdx !== -1) {
      setCurrentIndex(targetIdx);
      setIsFlipped(false);
      setActiveTab("REVIEW");
    }
  };

  const getGenderColor = (gender?: string) => {
    switch (gender) {
      case "MASC":
        return "#3B82F6"; // Blue
      case "FEM":
        return "#EF4444"; // Rose / Red
      case "NEUT":
        return "#10B981"; // Emerald / Green
      case "PL":
        return "#8B5CF6"; // Purple
      default:
        return "#6366F1";
    }
  };

  // Filtered Cards for Lexicon Directory Tab
  const filteredCards = cards.filter((c) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchesDe = c.word_de.toLowerCase().includes(q) || c.lemma_de.toLowerCase().includes(q);
      const matchesL1 = c.meaning_l1.toLowerCase().includes(q);
      const matchesEx = c.sample_sentence_de.toLowerCase().includes(q) || c.sample_sentence_l1.toLowerCase().includes(q);
      const matchesRule = c.rule_explanation.toLowerCase().includes(q);
      if (!matchesDe && !matchesL1 && !matchesEx && !matchesRule) return false;
    }

    if (genderFilter !== "ALL") {
      if (genderFilter === "OTHER") {
        if (c.gender === "MASC" || c.gender === "FEM" || c.gender === "NEUT" || c.gender === "PL") return false;
      } else if (c.gender !== genderFilter) {
        return false;
      }
    }

    if (statusFilter !== "ALL") {
      const due = isDue(c);
      if (statusFilter === "DUE" && !due) return false;
      if (statusFilter === "MASTERED" && (due || c.consecutive_correct < 2)) return false;
      if (statusFilter === "LEARNING" && (!due && c.consecutive_correct >= 2)) return false;
    }

    if (cefrFilter !== "ALL" && c.cefr_level !== cefrFilter) {
      return false;
    }

    return true;
  });

  const dueCount = cards.filter(isDue).length;
  const masteredCount = cards.filter((c) => !isDue(c) && c.consecutive_correct >= 2).length;

  return (
    <div style={{ maxWidth: "960px", margin: "0 auto", paddingBottom: "2rem" }}>
      
      {/* Top Header & Back Button */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h2 style={{ fontSize: "1.6rem", fontWeight: "800", color: "#F9FAFB", marginBottom: "0.2rem" }}>
            Spaced Repetition & Lexicon Directory
          </h2>
          <p style={{ color: "#9CA3AF", fontSize: "0.85rem" }}>
            FSRS Epistemic Memory Consolidation & Full Vocabulary Bank
          </p>
        </div>

        <button
          onClick={onBackToHub}
          style={{
            background: "rgba(255, 255, 255, 0.08)",
            border: "1px solid rgba(255, 255, 255, 0.15)",
            color: "#E5E7EB",
            padding: "0.5rem 1rem",
            borderRadius: "8px",
            fontSize: "0.85rem",
            fontWeight: "600",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "0.35rem",
          }}
        >
          <span>⌂</span>
          <span>Learning Hub</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div
        style={{
          display: "flex",
          gap: "0.5rem",
          background: "rgba(15, 23, 42, 0.7)",
          padding: "0.35rem",
          borderRadius: "12px",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          marginBottom: "1.75rem",
          flexWrap: "wrap",
        }}
      >
        <button
          onClick={() => setActiveTab("REVIEW")}
          style={{
            padding: "0.55rem 1.15rem",
            borderRadius: "8px",
            border: "none",
            background: activeTab === "REVIEW" ? "rgba(99, 102, 241, 0.25)" : "transparent",
            color: activeTab === "REVIEW" ? "#A5B4FC" : "#9CA3AF",
            fontWeight: "700",
            fontSize: "0.88rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <span>📖</span>
          <span>3D Review Deck {dueCount > 0 && <span style={{ background: "#EF4444", color: "#fff", padding: "0.1rem 0.4rem", borderRadius: "10px", fontSize: "0.72rem" }}>{dueCount} Due</span>}</span>
        </button>

        <button
          onClick={() => setActiveTab("LEXICON")}
          style={{
            padding: "0.55rem 1.15rem",
            borderRadius: "8px",
            border: "none",
            background: activeTab === "LEXICON" ? "rgba(59, 130, 246, 0.25)" : "transparent",
            color: activeTab === "LEXICON" ? "#93C5FD" : "#9CA3AF",
            fontWeight: "700",
            fontSize: "0.88rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <span>📚</span>
          <span>Word Directory & Search ({cards.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("GRAMMAR_RULES")}
          style={{
            padding: "0.55rem 1.15rem",
            borderRadius: "8px",
            border: "none",
            background: activeTab === "GRAMMAR_RULES" ? "rgba(16, 185, 129, 0.25)" : "transparent",
            color: activeTab === "GRAMMAR_RULES" ? "#6EE7B7" : "#9CA3AF",
            fontWeight: "700",
            fontSize: "0.88rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <span>📐</span>
          <span>Visual Grammar ({VISUAL_GRAMMAR_CARDS.length})</span>
        </button>
      </div>

      {/* ========================================================= */}
      {/* TAB 1: 3D INTERACTIVE FLASHCARD REVIEW DECK               */}
      {/* ========================================================= */}
      {activeTab === "REVIEW" && currentCard && (
        <div>
          {/* Card Counter & Stats Indicator */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem", fontSize: "0.82rem", color: "#9CA3AF" }}>
            <span>Card {currentIndex + 1} of {cards.length}</span>
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <span>Stability: <strong style={{ color: "#60A5FA" }}>{currentCard.stability}d</strong></span>
              <span>Retrievability: <strong style={{ color: currentCard.retrievability >= 0.85 ? "#34D399" : "#F59E0B" }}>{Math.round(currentCard.retrievability * 100)}%</strong></span>
              {isDue(currentCard) ? (
                <span style={{ color: "#EF4444", fontWeight: "700" }}>● Due for Recall</span>
              ) : (
                <span style={{ color: "#10B981", fontWeight: "700" }}>● Mastered</span>
              )}
            </div>
          </div>

          {/* 3D Flashcard Container */}
          <div
            onClick={handleFlip}
            style={{
              minHeight: "340px",
              background: "linear-gradient(135deg, rgba(30, 41, 59, 0.85), rgba(15, 23, 42, 0.95))",
              backdropFilter: "blur(20px)",
              border: `1.5px solid ${isFlipped ? "rgba(16, 185, 129, 0.4)" : "rgba(99, 102, 241, 0.35)"}`,
              borderRadius: "20px",
              padding: "2rem",
              cursor: "pointer",
              boxShadow: "0 15px 35px rgba(0, 0, 0, 0.4)",
              position: "relative",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              transition: "border-color 0.2s ease, transform 0.15s ease",
            }}
          >
            {/* Front of Card */}
            {!isFlipped ? (
              <>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
                    <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                      {currentCard.gender && (
                        <span
                          style={{
                            background: `${getGenderColor(currentCard.gender)}20`,
                            color: getGenderColor(currentCard.gender),
                            border: `1px solid ${getGenderColor(currentCard.gender)}50`,
                            fontSize: "0.75rem",
                            fontWeight: "800",
                            padding: "0.2rem 0.6rem",
                            borderRadius: "6px",
                          }}
                        >
                          {currentCard.gender}
                        </span>
                      )}
                      <span
                        style={{
                          background: "rgba(255, 255, 255, 0.06)",
                          color: "#D1D5DB",
                          fontSize: "0.75rem",
                          padding: "0.2rem 0.6rem",
                          borderRadius: "6px",
                        }}
                      >
                        {currentCard.part_of_speech}
                      </span>
                    </div>

                    <span
                      style={{
                        background: "rgba(16, 185, 129, 0.15)",
                        color: "#34D399",
                        border: "1px solid rgba(16, 185, 129, 0.3)",
                        fontSize: "0.75rem",
                        fontWeight: "700",
                        padding: "0.2rem 0.55rem",
                        borderRadius: "6px",
                      }}
                    >
                      {currentCard.cefr_level}
                    </span>
                  </div>

                  {/* Main German Lemma */}
                  <div style={{ textAlign: "center", margin: "2rem 0 1.5rem" }}>
                    <h1 style={{ fontSize: "2.5rem", fontWeight: "800", color: "#FFFFFF", letterSpacing: "-0.02em" }}>
                      {currentCard.word_de}
                    </h1>
                    <button
                      type="button"
                      onClick={(e) => handleSpeak(currentCard.word_de, e)}
                      style={{
                        background: "rgba(99, 102, 241, 0.2)",
                        border: "1px solid rgba(99, 102, 241, 0.4)",
                        color: "#A5B4FC",
                        fontSize: "0.85rem",
                        fontWeight: "600",
                        padding: "0.35rem 0.9rem",
                        borderRadius: "20px",
                        marginTop: "0.75rem",
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.4rem",
                      }}
                    >
                      <span>🔊</span>
                      <span>{isSpeaking ? "Playing..." : "Pronounce"}</span>
                    </button>
                  </div>
                </div>

                <div style={{ textAlign: "center", color: "#6B7280", fontSize: "0.82rem" }}>
                  🖱️ Click card to reveal English meaning, grammar rules, and sample context
                </div>
              </>
            ) : (
              /* Back of Card */
              <>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                    <span style={{ fontSize: "0.8rem", color: "#10B981", fontWeight: "700", textTransform: "uppercase" }}>
                      English Meaning (L1)
                    </span>
                    <span
                      style={{
                        background: "rgba(99, 102, 241, 0.2)",
                        color: "#A5B4FC",
                        fontSize: "0.72rem",
                        padding: "0.2rem 0.5rem",
                        borderRadius: "4px",
                      }}
                    >
                      Interval: {currentCard.interval_days}d
                    </span>
                  </div>

                  <h2 style={{ fontSize: "1.75rem", fontWeight: "700", color: "#34D399", marginBottom: "1.25rem" }}>
                    {currentCard.meaning_l1}
                  </h2>

                  {/* Contextual Sample Sentence */}
                  <div
                    style={{
                      background: "rgba(0, 0, 0, 0.35)",
                      border: "1px solid rgba(255, 255, 255, 0.08)",
                      borderRadius: "10px",
                      padding: "0.9rem 1.1rem",
                      marginBottom: "1rem",
                    }}
                  >
                    <div style={{ color: "#F3F4F6", fontSize: "0.95rem", fontWeight: "600", marginBottom: "0.25rem" }}>
                      „{currentCard.sample_sentence_de}“
                    </div>
                    <div style={{ color: "#9CA3AF", fontSize: "0.82rem" }}>
                      {currentCard.sample_sentence_l1}
                    </div>
                  </div>

                  {/* Linguistic Rule Explanation */}
                  <div
                    style={{
                      background: "rgba(99, 102, 241, 0.08)",
                      borderLeft: "3px solid #6366F1",
                      padding: "0.7rem 0.9rem",
                      borderRadius: "0 8px 8px 0",
                      fontSize: "0.8rem",
                      color: "#C7D2FE",
                      lineHeight: "1.45",
                    }}
                  >
                    <strong>Rule:</strong> {currentCard.rule_explanation}
                  </div>
                </div>

                <div style={{ textAlign: "center", color: "#6B7280", fontSize: "0.82rem", marginTop: "1rem" }}>
                  Rate your active recall below to update stability
                </div>
              </>
            )}
          </div>

          {/* SM-2 Spaced Repetition Grading Controls */}
          <div style={{ marginTop: "1.5rem" }}>
            <div style={{ fontSize: "0.82rem", color: "#9CA3AF", marginBottom: "0.6rem", textAlign: "center", fontWeight: "600" }}>
              Evaluate Retrievability & Next Interval
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.75rem" }}>
              <button
                type="button"
                onClick={() => handleGrade(1)}
                style={{
                  background: "rgba(239, 68, 68, 0.15)",
                  border: "1px solid #EF4444",
                  color: "#FCA5A5",
                  padding: "0.75rem 0.5rem",
                  borderRadius: "10px",
                  fontWeight: "700",
                  fontSize: "0.85rem",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "0.2rem",
                }}
              >
                <span>Again</span>
                <span style={{ fontSize: "0.72rem", color: "#F87171", fontWeight: "500" }}>1 day</span>
              </button>

              <button
                type="button"
                onClick={() => handleGrade(2)}
                style={{
                  background: "rgba(245, 158, 11, 0.15)",
                  border: "1px solid #F59E0B",
                  color: "#FCD34D",
                  padding: "0.75rem 0.5rem",
                  borderRadius: "10px",
                  fontWeight: "700",
                  fontSize: "0.85rem",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "0.2rem",
                }}
              >
                <span>Hard</span>
                <span style={{ fontSize: "0.72rem", color: "#FBBF24", fontWeight: "500" }}>{Math.max(1, Math.round(currentCard.interval_days * 1.2))}d</span>
              </button>

              <button
                type="button"
                onClick={() => handleGrade(3)}
                style={{
                  background: "rgba(59, 130, 246, 0.15)",
                  border: "1px solid #3B82F6",
                  color: "#93C5FD",
                  padding: "0.75rem 0.5rem",
                  borderRadius: "10px",
                  fontWeight: "700",
                  fontSize: "0.85rem",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "0.2rem",
                }}
              >
                <span>Good</span>
                <span style={{ fontSize: "0.72rem", color: "#60A5FA", fontWeight: "500" }}>{Math.max(1, Math.round(currentCard.interval_days * currentCard.ease_factor))}d</span>
              </button>

              <button
                type="button"
                onClick={() => handleGrade(4)}
                style={{
                  background: "rgba(16, 185, 129, 0.15)",
                  border: "1px solid #10B981",
                  color: "#6EE7B7",
                  padding: "0.75rem 0.5rem",
                  borderRadius: "10px",
                  fontWeight: "700",
                  fontSize: "0.85rem",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "0.2rem",
                }}
              >
                <span>Easy</span>
                <span style={{ fontSize: "0.72rem", color: "#34D399", fontWeight: "500" }}>{Math.max(1, Math.round(currentCard.interval_days * currentCard.ease_factor * 1.3))}d</span>
              </button>
            </div>
          </div>

          {/* Quick Deck Navigation Bar */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1.5rem" }}>
            <button
              onClick={() => {
                setIsFlipped(false);
                setCurrentIndex((prev) => (prev > 0 ? prev - 1 : cards.length - 1));
              }}
              style={{
                background: "rgba(255, 255, 255, 0.05)",
                border: "1px solid rgba(255, 255, 255, 0.1)",
                color: "#D1D5DB",
                padding: "0.45rem 0.9rem",
                borderRadius: "8px",
                fontSize: "0.82rem",
                cursor: "pointer",
              }}
            >
              ← Previous Card
            </button>

            <button
              onClick={() => setActiveTab("LEXICON")}
              style={{
                background: "transparent",
                border: "none",
                color: "#6366F1",
                fontSize: "0.82rem",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              Browse Full Lexicon Directory →
            </button>

            <button
              onClick={() => {
                setIsFlipped(false);
                setCurrentIndex((prev) => (prev < cards.length - 1 ? prev + 1 : 0));
              }}
              style={{
                background: "rgba(255, 255, 255, 0.05)",
                border: "1px solid rgba(255, 255, 255, 0.1)",
                color: "#D1D5DB",
                padding: "0.45rem 0.9rem",
                borderRadius: "8px",
                fontSize: "0.82rem",
                cursor: "pointer",
              }}
            >
              Next Card →
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: SEARCHABLE LEXICON DIRECTORY                       */}
      {/* ========================================================= */}
      {activeTab === "LEXICON" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          
          {/* Search & Filter Bar Controls */}
          <div
            style={{
              background: "rgba(15, 23, 42, 0.8)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              borderRadius: "14px",
              padding: "1.25rem",
              display: "flex",
              flexDirection: "column",
              gap: "1rem",
            }}
          >
            {/* Search Input Box */}
            <div style={{ position: "relative" }}>
              <span style={{ position: "absolute", left: "0.9rem", top: "50%", transform: "translateY(-50%)", color: "#9CA3AF", fontSize: "0.9rem" }}>
                🔍
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search vocabulary by German lemma, English translation, rule, or example..."
                style={{
                  width: "100%",
                  background: "rgba(0, 0, 0, 0.4)",
                  border: "1px solid rgba(99, 102, 241, 0.3)",
                  borderRadius: "10px",
                  padding: "0.65rem 1rem 0.65rem 2.5rem",
                  color: "#FFFFFF",
                  fontSize: "0.9rem",
                  outline: "none",
                }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  style={{
                    position: "absolute",
                    right: "0.8rem",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "transparent",
                    border: "none",
                    color: "#9CA3AF",
                    cursor: "pointer",
                    fontSize: "0.85rem",
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            {/* Filter Pills */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
              
              {/* Gender Filter */}
              <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}>
                <span style={{ fontSize: "0.75rem", color: "#9CA3AF", fontWeight: "600", marginRight: "0.2rem" }}>Gender:</span>
                {(["ALL", "MASC", "FEM", "NEUT", "OTHER"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGenderFilter(g)}
                    style={{
                      background: genderFilter === g ? "rgba(99, 102, 241, 0.3)" : "rgba(255, 255, 255, 0.05)",
                      border: `1px solid ${genderFilter === g ? "rgba(99, 102, 241, 0.6)" : "rgba(255, 255, 255, 0.08)"}`,
                      color: genderFilter === g ? "#FFFFFF" : "#9CA3AF",
                      fontSize: "0.72rem",
                      fontWeight: genderFilter === g ? "700" : "500",
                      padding: "0.25rem 0.6rem",
                      borderRadius: "6px",
                      cursor: "pointer",
                    }}
                  >
                    {g === "ALL" ? "All" : g === "MASC" ? "der (M)" : g === "FEM" ? "die (F)" : g === "NEUT" ? "das (N)" : "Other"}
                  </button>
                ))}
              </div>

              {/* Status Filter */}
              <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}>
                <span style={{ fontSize: "0.75rem", color: "#9CA3AF", fontWeight: "600", marginRight: "0.2rem" }}>Status:</span>
                {(["ALL", "DUE", "MASTERED", "LEARNING"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    style={{
                      background: statusFilter === st ? "rgba(16, 185, 129, 0.25)" : "rgba(255, 255, 255, 0.05)",
                      border: `1px solid ${statusFilter === st ? "rgba(16, 185, 129, 0.5)" : "rgba(255, 255, 255, 0.08)"}`,
                      color: statusFilter === st ? "#34D399" : "#9CA3AF",
                      fontSize: "0.72rem",
                      fontWeight: statusFilter === st ? "700" : "500",
                      padding: "0.25rem 0.6rem",
                      borderRadius: "6px",
                      cursor: "pointer",
                    }}
                  >
                    {st === "ALL" ? "All Statuses" : st === "DUE" ? `🔴 Due (${dueCount})` : st === "MASTERED" ? "🟢 Mastered" : "🟡 Learning"}
                  </button>
                ))}
              </div>

              {/* CEFR Level Filter */}
              <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                <span style={{ fontSize: "0.75rem", color: "#9CA3AF", fontWeight: "600", marginRight: "0.2rem" }}>CEFR:</span>
                {(["ALL", "A1", "A2", "B1"] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setCefrFilter(lvl as any)}
                    style={{
                      background: cefrFilter === lvl ? "rgba(245, 158, 11, 0.25)" : "rgba(255, 255, 255, 0.05)",
                      border: `1px solid ${cefrFilter === lvl ? "rgba(245, 158, 11, 0.5)" : "rgba(255, 255, 255, 0.08)"}`,
                      color: cefrFilter === lvl ? "#FCD34D" : "#9CA3AF",
                      fontSize: "0.72rem",
                      fontWeight: cefrFilter === lvl ? "700" : "500",
                      padding: "0.25rem 0.55rem",
                      borderRadius: "6px",
                      cursor: "pointer",
                    }}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

            </div>
          </div>

          {/* Results Summary Counter */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem", color: "#9CA3AF", padding: "0 0.5rem" }}>
            <span>
              Showing <strong style={{ color: "#F3F4F6" }}>{filteredCards.length}</strong> of {cards.length} vocabulary words
            </span>
            <span>
              Memory Stability Range: <strong style={{ color: "#60A5FA" }}>1.0d – 6.0d</strong>
            </span>
          </div>

          {/* Word List Items */}
          {filteredCards.length === 0 ? (
            <div
              style={{
                background: "rgba(15, 23, 42, 0.6)",
                border: "1px dashed rgba(255, 255, 255, 0.15)",
                borderRadius: "14px",
                padding: "3rem 1.5rem",
                textAlign: "center",
                color: "#9CA3AF",
              }}
            >
              <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>🔍</div>
              <div style={{ fontSize: "1rem", fontWeight: "700", color: "#F3F4F6", marginBottom: "0.3rem" }}>
                No vocabulary items found
              </div>
              <div style={{ fontSize: "0.85rem", maxWidth: "400px", margin: "0 auto 1.25rem" }}>
                No flashcards match your current search query "{searchQuery}" or filter combination.
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setGenderFilter("ALL");
                  setStatusFilter("ALL");
                  setCefrFilter("ALL");
                }}
                style={{
                  background: "rgba(99, 102, 241, 0.2)",
                  border: "1px solid rgba(99, 102, 241, 0.4)",
                  color: "#A5B4FC",
                  padding: "0.45rem 1rem",
                  borderRadius: "8px",
                  fontSize: "0.82rem",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
              {filteredCards.map((card) => {
                const cardDue = isDue(card);
                const retrievabilityPct = Math.round(card.retrievability * 100);

                return (
                  <div
                    key={card.id}
                    style={{
                      background: "linear-gradient(135deg, rgba(30, 41, 59, 0.75), rgba(15, 23, 42, 0.85))",
                      backdropFilter: "blur(16px)",
                      border: "1px solid rgba(255, 255, 255, 0.08)",
                      borderRadius: "14px",
                      padding: "1.25rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.75rem",
                      transition: "border-color 0.15s ease",
                    }}
                  >
                    {/* Top Row: Lemma, Gender, POS, CEFR, Actions */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "0.5rem" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                        {card.gender && (
                          <span
                            style={{
                              background: `${getGenderColor(card.gender)}20`,
                              color: getGenderColor(card.gender),
                              border: `1px solid ${getGenderColor(card.gender)}50`,
                              fontSize: "0.75rem",
                              fontWeight: "800",
                              padding: "0.15rem 0.55rem",
                              borderRadius: "6px",
                            }}
                          >
                            {card.gender}
                          </span>
                        )}

                        <span style={{ fontSize: "1.25rem", fontWeight: "800", color: "#FFFFFF" }}>
                          {card.word_de}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => handleSpeak(card.word_de, e)}
                          title="Listen to pronunciation"
                          style={{
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            fontSize: "1rem",
                            padding: "0.1rem 0.3rem",
                          }}
                        >
                          🔊
                        </button>

                        <span style={{ fontSize: "0.95rem", color: "#34D399", fontWeight: "600" }}>
                          ➔ {card.meaning_l1}
                        </span>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <span
                          style={{
                            background: cardDue ? "rgba(239, 68, 68, 0.15)" : "rgba(16, 185, 129, 0.15)",
                            border: `1px solid ${cardDue ? "rgba(239, 68, 68, 0.4)" : "rgba(16, 185, 129, 0.4)"}`,
                            color: cardDue ? "#FCA5A5" : "#6EE7B7",
                            fontSize: "0.72rem",
                            fontWeight: "700",
                            padding: "0.15rem 0.5rem",
                            borderRadius: "6px",
                          }}
                        >
                          {cardDue ? "● Due for Review" : "● Mastered"}
                        </span>

                        <span
                          style={{
                            background: "rgba(255, 255, 255, 0.06)",
                            color: "#D1D5DB",
                            fontSize: "0.72rem",
                            padding: "0.15rem 0.5rem",
                            borderRadius: "6px",
                          }}
                        >
                          {card.cefr_level}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleJumpToCard(card.id)}
                          style={{
                            background: "linear-gradient(135deg, #4F46E5, #3B82F6)",
                            border: "none",
                            borderRadius: "6px",
                            color: "#FFFFFF",
                            fontSize: "0.75rem",
                            fontWeight: "700",
                            padding: "0.25rem 0.7rem",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "0.3rem",
                          }}
                        >
                          <span>▶ Practice Card</span>
                        </button>
                      </div>
                    </div>

                    {/* Middle Row: Sample Sentence */}
                    <div
                      style={{
                        background: "rgba(0, 0, 0, 0.25)",
                        border: "1px solid rgba(255, 255, 255, 0.05)",
                        borderRadius: "8px",
                        padding: "0.6rem 0.85rem",
                        fontSize: "0.85rem",
                      }}
                    >
                      <div style={{ color: "#F3F4F6", fontWeight: "600" }}>
                        „{card.sample_sentence_de}“
                      </div>
                      <div style={{ color: "#9CA3AF", fontSize: "0.78rem", marginTop: "0.15rem" }}>
                        {card.sample_sentence_l1}
                      </div>
                    </div>

                    {/* Bottom Row: Rule & Memory Status */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem", fontSize: "0.75rem", color: "#9CA3AF" }}>
                      <div style={{ flex: 1, minWidth: "220px" }}>
                        <span style={{ color: "#A5B4FC", fontWeight: "600" }}>Rule: </span>
                        <span>{card.rule_explanation}</span>
                      </div>

                      <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
                        <span>Stability: <strong style={{ color: "#60A5FA" }}>{card.stability}d</strong></span>
                        <span>Ease Factor: <strong style={{ color: "#F59E0B" }}>{card.ease_factor}</strong></span>
                        <span>
                          Retrievability: <strong style={{ color: retrievabilityPct >= 85 ? "#34D399" : "#EF4444" }}>{retrievabilityPct}%</strong>
                        </span>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: VISUAL GRAMMAR RULES LIBRARY                      */}
      {/* ========================================================= */}
      {activeTab === "GRAMMAR_RULES" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {VISUAL_GRAMMAR_CARDS.map((rule) => (
            <div
              key={rule.id}
              style={{
                background: "rgba(17, 24, 39, 0.8)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: "16px",
                padding: "1.5rem",
                boxShadow: "0 8px 25px rgba(0, 0, 0, 0.3)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.75rem" }}>
                <div>
                  <span
                    style={{
                      background: "rgba(16, 185, 129, 0.2)",
                      color: "#34D399",
                      fontSize: "0.72rem",
                      fontWeight: "800",
                      padding: "0.2rem 0.55rem",
                      borderRadius: "6px",
                      textTransform: "uppercase",
                    }}
                  >
                    {rule.category}
                  </span>
                  <h3 style={{ fontSize: "1.2rem", fontWeight: "700", color: "#F9FAFB", marginTop: "0.4rem" }}>
                    {rule.title}
                  </h3>
                </div>

                <span
                  style={{
                    background: "rgba(255, 255, 255, 0.08)",
                    color: "#D1D5DB",
                    padding: "0.2rem 0.55rem",
                    borderRadius: "6px",
                    fontSize: "0.75rem",
                    fontWeight: "700",
                  }}
                >
                  {rule.cefr_level}
                </span>
              </div>

              <p style={{ color: "#9CA3AF", fontSize: "0.88rem", lineHeight: "1.5", marginBottom: "1.25rem" }}>
                {rule.summary}
              </p>

              {/* Key Rules List */}
              <div
                style={{
                  background: "rgba(0, 0, 0, 0.3)",
                  border: "1px solid rgba(255, 255, 255, 0.06)",
                  borderRadius: "10px",
                  padding: "1rem 1.25rem",
                  marginBottom: "1.25rem",
                }}
              >
                <div style={{ fontSize: "0.78rem", color: "#F59E0B", fontWeight: "700", textTransform: "uppercase", marginBottom: "0.5rem" }}>
                  Core Syntactic Rules
                </div>
                <ul style={{ margin: "0", paddingLeft: "1.25rem", display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                  {rule.key_rules.map((kr, idx) => (
                    <li key={idx} style={{ color: "#E5E7EB", fontSize: "0.85rem" }}>
                      {kr}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Examples with Highlighting */}
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {rule.examples.map((ex, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: "rgba(99, 102, 241, 0.08)",
                      borderLeft: "3px solid #6366F1",
                      padding: "0.6rem 0.9rem",
                      borderRadius: "0 8px 8px 0",
                    }}
                  >
                    <div style={{ color: "#F3F4F6", fontWeight: "600", fontSize: "0.9rem" }}>
                      {ex.de}
                    </div>
                    <div style={{ color: "#9CA3AF", fontSize: "0.8rem", marginTop: "0.15rem" }}>
                      {ex.en}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
}
