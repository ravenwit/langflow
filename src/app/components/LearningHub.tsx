import React, { useState, useMemo } from "react";
import { computeRadarArea, DEFAULT_GRAMMAR_DIMENSIONS, derivePrioritizedWeaknesses, calculateRetrievability } from "@/lib/flashcards/scheduler";
import type { GrammarDimension, WeaknessConcept, FlashcardItem } from "@/lib/flashcards/types";
import type { Scenario } from "@/lib/scenario/types";
import type { UserProfile } from "@/lib/mastery/types";
import { analyzeGermanConstituent } from "@/lib/delivery/breakdown";

interface LearningHubProps {
  userProfile: UserProfile;
  activeScenario: Scenario;
  dueCardsCount: number;
  masteredVocabCount: number;
  learningVocabCount: number;
  grammarDimensions?: GrammarDimension[];
  streakDays?: number;
  flashcards?: FlashcardItem[];
  onUpdateInterestAnchors?: (anchors: string[]) => void;
  onStartScenario: () => void;
  onPracticeWeakness: (conceptId: string) => void;
  onOpenFlashcards: () => void;
  onOpenSandbox: () => void;
  onOpenTutor: () => void;
}

export function LearningHub({
  userProfile,
  activeScenario,
  dueCardsCount,
  masteredVocabCount,
  learningVocabCount,
  grammarDimensions = DEFAULT_GRAMMAR_DIMENSIONS,
  streakDays = 7,
  flashcards = [],
  onUpdateInterestAnchors,
  onStartScenario,
  onPracticeWeakness,
  onOpenFlashcards,
  onOpenSandbox,
  onOpenTutor,
}: LearningHubProps) {
  // Ensure safe fallback dimensions if empty
  const dims = grammarDimensions && grammarDimensions.length === 6 ? grammarDimensions : DEFAULT_GRAMMAR_DIMENSIONS;

  const radarScores = dims.map((d) => Math.max(0.0, Math.min(1.0, d.score)));
  const radarArea = computeRadarArea(radarScores);
  const maxPossibleArea = 2.598076; // (sqrt(3)/4)*6
  const areaPercentage = Math.max(0, Math.min(100, Math.round((radarArea / maxPossibleArea) * 100)));

  const prioritizedWeaknesses: WeaknessConcept[] = derivePrioritizedWeaknesses(dims);

  // Top keyword anchor management state
  const [newTopicInput, setNewTopicInput] = useState("");
  const [showTopicInput, setShowTopicInput] = useState(false);

  // Lexicon Matrix Drawer state
  const [lexiconSearch, setLexiconSearch] = useState("");
  const [lexiconFilter, setLexiconFilter] = useState<"ALL" | "DUE" | "MASTERED" | "LEARNING">("ALL");
  const [isLexiconExpanded, setIsLexiconExpanded] = useState(false);

  // Pronunciation helper
  const playPronunciation = (text: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "de-DE";
      utterance.rate = 0.85;
      window.speechSynthesis.speak(utterance);
    }
  };

  // Extract interest domain strings
  const activeTopics = useMemo(() => {
    return userProfile.interest_domains?.map((d) => d.domain_label) || ["computational physics", "academic collaboration"];
  }, [userProfile.interest_domains]);

  const handleAddTopic = (topic: string) => {
    const trimmed = topic.trim();
    if (!trimmed || activeTopics.includes(trimmed)) return;
    const updated = [...activeTopics, trimmed];
    if (onUpdateInterestAnchors) {
      onUpdateInterestAnchors(updated);
    }
    setNewTopicInput("");
    setShowTopicInput(false);
  };

  const handleRemoveTopic = (topicToRemove: string) => {
    const updated = activeTopics.filter((t) => t !== topicToRemove);
    if (onUpdateInterestAnchors) {
      onUpdateInterestAnchors(updated.length > 0 ? updated : ["academic collaboration"]);
    }
  };

  // Helper for parsing vocabulary item into word + English translation + gender badge
  const formatVocabularyItem = (raw: string) => {
    const analysis = analyzeGermanConstituent(raw, 0, [raw]);
    let genderTag: { label: string; color: string; bg: string } | null = null;

    const lower = raw.toLowerCase();
    const morph = analysis.morphology || "";
    const pos = analysis.part_of_speech || "";

    if (lower.startsWith("der ") || morph.includes("Masc") || pos.includes("Masculine")) {
      genderTag = { label: "der", color: "#38BDF8", bg: "rgba(56, 189, 248, 0.15)" };
    } else if (lower.startsWith("die ") || morph.includes("Fem") || pos.includes("Feminine")) {
      genderTag = { label: "die", color: "#FB7185", bg: "rgba(251, 113, 133, 0.15)" };
    } else if (lower.startsWith("das ") || morph.includes("Neut") || pos.includes("Neuter")) {
      genderTag = { label: "das", color: "#34D399", bg: "rgba(52, 211, 153, 0.15)" };
    } else if (pos.toLowerCase().includes("verb")) {
      genderTag = { label: "verb", color: "#FBBF24", bg: "rgba(251, 191, 36, 0.15)" };
    }

    return {
      word: raw,
      lemma: analysis.lemma_de,
      meaning: analysis.meaning_l1,
      genderTag,
    };
  };

  const filteredLexicon = useMemo(() => {
    return (flashcards || []).filter((card) => {
      const matchesSearch =
        card.lemma_de.toLowerCase().includes(lexiconSearch.toLowerCase()) ||
        (card.meaning_l1 && card.meaning_l1.toLowerCase().includes(lexiconSearch.toLowerCase())) ||
        (card.sample_sentence_de && card.sample_sentence_de.toLowerCase().includes(lexiconSearch.toLowerCase()));

      if (!matchesSearch) return false;

      const elapsedDays = card.last_reviewed_at
        ? (Date.now() - new Date(card.last_reviewed_at).getTime()) / 86400000
        : 999;
      const r = calculateRetrievability(elapsedDays, card.stability);
      const isDue = r < 0.85;
      const isMastered = card.stability >= 5.0 && !isDue;

      if (lexiconFilter === "DUE") return isDue;
      if (lexiconFilter === "MASTERED") return isMastered;
      if (lexiconFilter === "LEARNING") return !isMastered && !isDue;
      return true;
    });
  }, [flashcards, lexiconSearch, lexiconFilter]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", maxWidth: "1100px", margin: "0 auto", paddingBottom: "2.5rem" }}>
      
      {/* ========================================================= */}
      {/* TOP TOPIC & KEYWORD ANCHOR BAR                            */}
      {/* ========================================================= */}
      <div
        style={{
          background: "rgba(17, 24, 39, 0.75)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "14px",
          padding: "0.85rem 1.25rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "0.75rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
          <span style={{ fontSize: "0.78rem", fontWeight: "700", color: "#818CF8", textTransform: "uppercase", letterSpacing: "0.5px" }}>
            Active Interest Anchors:
          </span>
          {activeTopics.map((topic) => (
            <span
              key={topic}
              style={{
                background: "rgba(99, 102, 241, 0.15)",
                border: "1px solid rgba(99, 102, 241, 0.35)",
                color: "#C7D2FE",
                fontSize: "0.8rem",
                fontWeight: "600",
                padding: "0.25rem 0.6rem",
                borderRadius: "20px",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
              }}
            >
              <span>{topic}</span>
              <button
                onClick={() => handleRemoveTopic(topic)}
                title="Remove topic anchor"
                style={{
                  background: "none",
                  border: "none",
                  color: "#A5B4FC",
                  cursor: "pointer",
                  fontSize: "0.85rem",
                  padding: "0",
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </span>
          ))}

          {showTopicInput ? (
            <div style={{ display: "inline-flex", gap: "0.35rem", alignItems: "center" }}>
              <input
                type="text"
                value={newTopicInput}
                onChange={(e) => setNewTopicInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddTopic(newTopicInput);
                  if (e.key === "Escape") setShowTopicInput(false);
                }}
                placeholder="Topic (e.g. 'Renewable Energy')..."
                autoFocus
                style={{
                  background: "rgba(0,0,0,0.5)",
                  border: "1px solid #6366F1",
                  color: "#ffffff",
                  padding: "0.25rem 0.6rem",
                  borderRadius: "8px",
                  fontSize: "0.8rem",
                  outline: "none",
                }}
              />
              <button
                onClick={() => handleAddTopic(newTopicInput)}
                style={{
                  background: "#6366F1",
                  border: "none",
                  color: "#ffffff",
                  padding: "0.25rem 0.55rem",
                  borderRadius: "6px",
                  fontSize: "0.75rem",
                  fontWeight: "700",
                  cursor: "pointer",
                }}
              >
                Add
              </button>
              <button
                onClick={() => setShowTopicInput(false)}
                style={{
                  background: "rgba(255,255,255,0.08)",
                  border: "none",
                  color: "#9CA3AF",
                  padding: "0.25rem 0.45rem",
                  borderRadius: "6px",
                  fontSize: "0.75rem",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowTopicInput(true)}
              style={{
                background: "rgba(255, 255, 255, 0.05)",
                border: "1px dashed rgba(255, 255, 255, 0.2)",
                color: "#9CA3AF",
                fontSize: "0.78rem",
                padding: "0.25rem 0.6rem",
                borderRadius: "20px",
                cursor: "pointer",
              }}
            >
              + Add Topic
            </button>
          )}
        </div>

        <div style={{ fontSize: "0.75rem", color: "#9CA3AF" }}>
          🔥 <strong style={{ color: "#F59E0B" }}>{streakDays} Day</strong> Streak
        </div>
      </div>

      {/* ========================================================= */}
      {/* ZONE 1: ACTION COCKPIT (Top Recommended Krashen i+1 Task) */}
      {/* ========================================================= */}
      <section
        style={{
          background: "linear-gradient(135deg, rgba(30, 41, 59, 0.85), rgba(15, 23, 42, 0.95))",
          backdropFilter: "blur(16px)",
          border: "1px solid rgba(99, 102, 241, 0.35)",
          borderRadius: "18px",
          padding: "1.75rem 2rem",
          boxShadow: "0 10px 30px rgba(0, 0, 0, 0.35)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Glow Accent */}
        <div
          style={{
            position: "absolute",
            top: "-40px",
            right: "-40px",
            width: "180px",
            height: "180px",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(99, 102, 241, 0.3) 0%, transparent 70%)",
            pointerEvents: "none",
          }}
        />

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1.25rem" }}>
          <div style={{ flex: "1 1 500px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.6rem" }}>
              <span
                style={{
                  background: "rgba(99, 102, 241, 0.2)",
                  color: "#818CF8",
                  border: "1px solid rgba(99, 102, 241, 0.4)",
                  fontSize: "0.75rem",
                  fontWeight: "700",
                  padding: "0.2rem 0.6rem",
                  borderRadius: "20px",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Today's Krashen $i+1$ Recommendation
              </span>
              <span
                style={{
                  background: "rgba(16, 185, 129, 0.2)",
                  color: "#34D399",
                  border: "1px solid rgba(16, 185, 129, 0.4)",
                  fontSize: "0.75rem",
                  fontWeight: "700",
                  padding: "0.2rem 0.6rem",
                  borderRadius: "20px",
                }}
              >
                CEFR {activeScenario.difficulty_level || "A2"}
              </span>
            </div>

            <h2 style={{ fontSize: "1.5rem", fontWeight: "800", color: "#F9FAFB", marginBottom: "0.35rem" }}>
              {activeScenario.domain_tag
                ? activeScenario.domain_tag.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())
                : "DACH Conversational Immersion"}
            </h2>
            
            {/* German Scenario Premise */}
            <p style={{ color: "#E5E7EB", fontSize: "0.95rem", lineHeight: "1.5", marginBottom: "0.35rem", fontWeight: "500" }}>
              {activeScenario.scenario_premise}
            </p>

            {/* English Translation of Premise */}
            {activeScenario.scenario_premise_l1 && (
              <p style={{ color: "#9CA3AF", fontSize: "0.85rem", fontStyle: "italic", lineHeight: "1.4" }}>
                "{activeScenario.scenario_premise_l1}"
              </p>
            )}
          </div>

          {/* 1-Click Primary Start Button */}
          <button
            onClick={onStartScenario}
            style={{
              background: "linear-gradient(135deg, #4F46E5, #10B981)",
              border: "none",
              borderRadius: "14px",
              color: "#ffffff",
              fontWeight: "700",
              fontSize: "1.05rem",
              padding: "1rem 2rem",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "0.65rem",
              boxShadow: "0 6px 24px rgba(99, 102, 241, 0.5)",
              transition: "transform 0.15s ease, box-shadow 0.15s ease",
            }}
          >
            <span style={{ fontSize: "1.2rem" }}>▶</span>
            <span>Start 6-Turn Workout</span>
          </button>
        </div>

        {/* Target Vocabulary Badges with Gender & English Translations */}
        <div style={{ marginTop: "1.5rem", borderTop: "1px solid rgba(255, 255, 255, 0.08)", paddingTop: "1.1rem" }}>
          <div style={{ fontSize: "0.75rem", textTransform: "uppercase", color: "#9CA3AF", fontWeight: "700", marginBottom: "0.65rem" }}>
            Target Vocabulary & Constituent Glosses:
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
            {(activeScenario.target_vocabulary || []).map((rawWord) => {
              const item = formatVocabularyItem(rawWord);
              return (
                <div
                  key={rawWord}
                  style={{
                    background: "rgba(255, 255, 255, 0.04)",
                    border: "1px solid rgba(255, 255, 255, 0.1)",
                    borderRadius: "10px",
                    padding: "0.4rem 0.75rem",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                  }}
                >
                  {item.genderTag && (
                    <span
                      style={{
                        background: item.genderTag.bg,
                        color: item.genderTag.color,
                        fontSize: "0.68rem",
                        fontWeight: "800",
                        padding: "0.15rem 0.4rem",
                        borderRadius: "4px",
                        textTransform: "uppercase",
                      }}
                    >
                      {item.genderTag.label}
                    </span>
                  )}
                  <span style={{ color: "#F9FAFB", fontWeight: "700", fontSize: "0.85rem" }}>
                    {item.word}
                  </span>
                  <span style={{ color: "#9CA3AF", fontSize: "0.8rem", fontStyle: "italic" }}>
                    — {item.meaning}
                  </span>
                  <button
                    onClick={() => playPronunciation(item.word)}
                    title="Hear German pronunciation"
                    style={{
                      background: "none",
                      border: "none",
                      color: "#818CF8",
                      cursor: "pointer",
                      fontSize: "0.85rem",
                      padding: "0 0.15rem",
                    }}
                  >
                    🔊
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Focus Tags */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "1.25rem", marginTop: "1rem", fontSize: "0.8rem", color: "#9CA3AF" }}>
          <div>
            <strong style={{ color: "#818CF8" }}>🎯 Focus Concepts:</strong> {activeScenario.target_grammar_concepts.join(", ") || "Satzklammer & Akkusativ"}
          </div>
          <div>
            <strong style={{ color: "#34D399" }}>⏱️ Structure:</strong> 6 Alternating Turns (VAKT MSLT)
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* ZONE 2: DUAL COLUMN (Mastery Radar & Concepts to Strengthen) */}
      {/* ========================================================= */}
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "1.5rem" }}>
        
        {/* Left Column: Grammar Mastery Radar */}
        <div
          style={{
            background: "rgba(17, 24, 39, 0.75)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "16px",
            padding: "1.5rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
            <div>
              <h3 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#F9FAFB" }}>
                Grammar Mastery Radar
              </h3>
              <p style={{ fontSize: "0.78rem", color: "#9CA3AF" }}>
                6 Core Morphosyntactic Dimensions
              </p>
            </div>
            <div
              style={{
                background: "rgba(99, 102, 241, 0.15)",
                border: "1px solid rgba(99, 102, 241, 0.3)",
                color: "#A5B4FC",
                padding: "0.25rem 0.6rem",
                borderRadius: "8px",
                fontSize: "0.75rem",
                fontWeight: "700",
              }}
            >
              Radar Area: {areaPercentage}%
            </div>
          </div>

          {/* Dimension Progress Bars */}
          <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
            {dims.map((dim) => {
              const scorePct = Math.round(dim.score * 100);
              const color =
                dim.score >= 0.8
                  ? "#10B981"
                  : dim.score >= 0.6
                    ? "#6366F1"
                    : "#F59E0B";

              return (
                <div key={dim.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem", marginBottom: "0.25rem" }}>
                    <span style={{ color: "#E5E7EB", fontWeight: "600" }}>{dim.name}</span>
                    <span style={{ color, fontWeight: "700" }}>{scorePct}%</span>
                  </div>
                  <div
                    style={{
                      height: "6px",
                      background: "rgba(255, 255, 255, 0.08)",
                      borderRadius: "3px",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${scorePct}%`,
                        height: "100%",
                        background: color,
                        borderRadius: "3px",
                        transition: "width 0.5s ease",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Concepts to Strengthen (Prioritized Weakness List) */}
        <div
          style={{
            background: "rgba(17, 24, 39, 0.75)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "16px",
            padding: "1.5rem",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
              <div>
                <h3 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#F9FAFB" }}>
                  Concepts to Strengthen
                </h3>
                <p style={{ fontSize: "0.78rem", color: "#9CA3AF" }}>
                  Prioritized by Diagnostic Error Frequency
                </p>
              </div>
              <span style={{ fontSize: "0.8rem", color: "#F59E0B" }}>⚠️ 3 Alerts</span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {prioritizedWeaknesses.map((item) => (
                <div
                  key={item.id}
                  style={{
                    background: "rgba(255, 255, 255, 0.03)",
                    border: "1px solid rgba(255, 255, 255, 0.06)",
                    borderRadius: "10px",
                    padding: "0.75rem 1rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.5rem",
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: "0.85rem", fontWeight: "600", color: "#F3F4F6" }}>
                      {item.label}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "#9CA3AF", marginTop: "0.15rem" }}>
                      Error Rate: <span style={{ color: "#EF4444", fontWeight: "700" }}>{Math.round(item.errorRate * 100)}%</span> • {item.lastPracticed}
                    </div>
                  </div>

                  <button
                    onClick={() => onPracticeWeakness(item.id)}
                    style={{
                      background: "rgba(99, 102, 241, 0.2)",
                      border: "1px solid rgba(99, 102, 241, 0.4)",
                      color: "#A5B4FC",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      padding: "0.35rem 0.7rem",
                      borderRadius: "6px",
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Practice
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              marginTop: "1.25rem",
              paddingTop: "0.75rem",
              borderTop: "1px solid rgba(255, 255, 255, 0.06)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span style={{ fontSize: "0.78rem", color: "#9CA3AF" }}>
              Need grammar clarification?
            </span>
            <button
              onClick={onOpenTutor}
              style={{
                background: "transparent",
                border: "none",
                color: "#6366F1",
                fontSize: "0.8rem",
                fontWeight: "600",
                cursor: "pointer",
                padding: "0",
              }}
            >
              Ask AI German Tutor →
            </button>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* ZONE 3: ACTIVE LEXICON DIRECTORY & GLOSSARY MATRIX        */}
      {/* ========================================================= */}
      <section
        style={{
          background: "rgba(17, 24, 39, 0.75)",
          backdropFilter: "blur(16px)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "16px",
          padding: "1.5rem",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", marginBottom: isLexiconExpanded ? "1.25rem" : "0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "1.75rem", flexWrap: "wrap" }}>
            <div>
              <div style={{ fontSize: "0.75rem", color: "#9CA3AF", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Active Lexicon
              </div>
              <div style={{ fontSize: "1.45rem", fontWeight: "800", color: "#F9FAFB", marginTop: "0.1rem" }}>
                {masteredVocabCount + learningVocabCount} <span style={{ fontSize: "0.85rem", fontWeight: "500", color: "#9CA3AF" }}>Words</span>
              </div>
            </div>

            <div style={{ display: "flex", gap: "1.25rem" }}>
              <div>
                <div style={{ fontSize: "0.75rem", color: "#10B981", fontWeight: "600" }}>● Mastered</div>
                <div style={{ fontSize: "1.1rem", fontWeight: "700", color: "#F9FAFB" }}>{masteredVocabCount}</div>
              </div>
              <div>
                <div style={{ fontSize: "0.75rem", color: "#F59E0B", fontWeight: "600" }}>● Learning</div>
                <div style={{ fontSize: "1.1rem", fontWeight: "700", color: "#F9FAFB" }}>{learningVocabCount}</div>
              </div>
              <div>
                <div style={{ fontSize: "0.75rem", color: "#EF4444", fontWeight: "600" }}>● Due Review</div>
                <div style={{ fontSize: "1.1rem", fontWeight: "700", color: "#F9FAFB" }}>{dueCardsCount}</div>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
            <button
              onClick={() => setIsLexiconExpanded((prev) => !prev)}
              style={{
                background: isLexiconExpanded ? "rgba(99, 102, 241, 0.25)" : "rgba(255, 255, 255, 0.06)",
                border: "1px solid rgba(99, 102, 241, 0.4)",
                color: "#A5B4FC",
                padding: "0.55rem 1rem",
                borderRadius: "10px",
                fontSize: "0.82rem",
                fontWeight: "600",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
              }}
            >
              <span>{isLexiconExpanded ? "▲ Hide Vocabulary Matrix" : "▼ Inspect Vocabulary Directory"}</span>
            </button>

            <button
              onClick={onOpenFlashcards}
              style={{
                background: dueCardsCount > 0 ? "rgba(239, 68, 68, 0.2)" : "rgba(255, 255, 255, 0.06)",
                border: `1px solid ${dueCardsCount > 0 ? "rgba(239, 68, 68, 0.4)" : "rgba(255, 255, 255, 0.1)"}`,
                color: dueCardsCount > 0 ? "#FCA5A5" : "#E5E7EB",
                padding: "0.55rem 1rem",
                borderRadius: "10px",
                fontSize: "0.82rem",
                fontWeight: "600",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.45rem",
              }}
            >
              <span>📖</span>
              <span>Spaced Repetition ({dueCardsCount})</span>
            </button>

            <button
              onClick={onOpenSandbox}
              style={{
                background: "rgba(99, 102, 241, 0.15)",
                border: "1px solid rgba(99, 102, 241, 0.3)",
                color: "#A5B4FC",
                padding: "0.55rem 1rem",
                borderRadius: "10px",
                fontSize: "0.82rem",
                fontWeight: "600",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.45rem",
              }}
            >
              <span>🎙️</span>
              <span>Roleplay Sandbox</span>
            </button>
          </div>
        </div>

        {/* Expandable Lexicon Directory Table */}
        {isLexiconExpanded && (
          <div style={{ marginTop: "1.25rem", borderTop: "1px solid rgba(255, 255, 255, 0.08)", paddingTop: "1.25rem" }}>
            
            {/* Filter & Search Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
              <div style={{ display: "flex", gap: "0.4rem" }}>
                {(["ALL", "DUE", "LEARNING", "MASTERED"] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setLexiconFilter(filter)}
                    style={{
                      background: lexiconFilter === filter ? "rgba(99, 102, 241, 0.3)" : "rgba(255, 255, 255, 0.04)",
                      border: lexiconFilter === filter ? "1px solid #6366F1" : "1px solid rgba(255, 255, 255, 0.08)",
                      color: lexiconFilter === filter ? "#ffffff" : "#9CA3AF",
                      padding: "0.3rem 0.7rem",
                      borderRadius: "6px",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={lexiconSearch}
                onChange={(e) => setLexiconSearch(e.target.value)}
                placeholder="Search German or English words..."
                style={{
                  background: "rgba(0, 0, 0, 0.4)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  color: "#ffffff",
                  padding: "0.4rem 0.8rem",
                  borderRadius: "8px",
                  fontSize: "0.82rem",
                  minWidth: "220px",
                }}
              />
            </div>

            {/* Vocabulary Matrix Grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: "0.75rem", maxHeight: "360px", overflowY: "auto", paddingRight: "0.5rem" }}>
              {filteredLexicon.map((card) => {
                const analysis = formatVocabularyItem(card.lemma_de);
                const elapsedDays = card.last_reviewed_at
                  ? (Date.now() - new Date(card.last_reviewed_at).getTime()) / 86400000
                  : 999;
                const r = calculateRetrievability(elapsedDays, card.stability);
                const rPct = Math.round(r * 100);

                return (
                  <div
                    key={card.id}
                    style={{
                      background: "rgba(255, 255, 255, 0.03)",
                      border: "1px solid rgba(255, 255, 255, 0.06)",
                      borderRadius: "10px",
                      padding: "0.75rem 1rem",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.35rem",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                        {analysis.genderTag && (
                          <span
                            style={{
                              background: analysis.genderTag.bg,
                              color: analysis.genderTag.color,
                              fontSize: "0.65rem",
                              fontWeight: "800",
                              padding: "0.1rem 0.35rem",
                              borderRadius: "4px",
                              textTransform: "uppercase",
                            }}
                          >
                            {analysis.genderTag.label}
                          </span>
                        )}
                        <span style={{ fontSize: "0.95rem", fontWeight: "700", color: "#F9FAFB" }}>
                          {card.lemma_de}
                        </span>
                        <button
                          onClick={() => playPronunciation(card.lemma_de)}
                          title="Pronounce word"
                          style={{
                            background: "none",
                            border: "none",
                            color: "#818CF8",
                            cursor: "pointer",
                            fontSize: "0.8rem",
                            padding: "0",
                          }}
                        >
                          🔊
                        </button>
                      </div>

                      <span
                        style={{
                          fontSize: "0.7rem",
                          fontWeight: "700",
                          color: r < 0.85 ? "#EF4444" : r >= 0.95 ? "#10B981" : "#F59E0B",
                        }}
                      >
                        {r < 0.85 ? "Due (R: " + rPct + "%)" : "Recall: " + rPct + "%"}
                      </span>
                    </div>

                    <div style={{ fontSize: "0.82rem", color: "#9CA3AF" }}>
                      <strong style={{ color: "#E5E7EB" }}>English:</strong> {card.meaning_l1 || analysis.meaning}
                    </div>

                    {card.sample_sentence_de && (
                      <div style={{ fontSize: "0.75rem", color: "#6EE7B7", fontStyle: "italic", borderTop: "1px dashed rgba(255,255,255,0.05)", paddingTop: "0.3rem", marginTop: "0.2rem" }}>
                        "{card.sample_sentence_de}"
                      </div>
                    )}
                  </div>
                );
              })}

              {filteredLexicon.length === 0 && (
                <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "2rem", color: "#9CA3AF", fontSize: "0.85rem" }}>
                  No vocabulary items match the current filter or search criteria.
                </div>
              )}
            </div>
          </div>
        )}
      </section>

    </div>
  );
}
