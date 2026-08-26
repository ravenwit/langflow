import React from "react";
import { computeRadarArea, DEFAULT_GRAMMAR_DIMENSIONS, derivePrioritizedWeaknesses } from "@/lib/flashcards/scheduler";
import type { GrammarDimension, WeaknessConcept, FlashcardItem } from "@/lib/flashcards/types";
import type { Scenario } from "@/lib/scenario/types";
import type { UserProfile } from "@/lib/mastery/types";

interface LearningHubProps {
  userProfile: UserProfile;
  activeScenario: Scenario;
  dueCardsCount: number;
  masteredVocabCount: number;
  learningVocabCount: number;
  grammarDimensions?: GrammarDimension[];
  streakDays?: number;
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

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.75rem", maxWidth: "1100px", margin: "0 auto", paddingBottom: "2rem" }}>
      
      {/* ========================================================= */}
      {/* ZONE 1: ACTION COCKPIT (Top Recommended Krashen i+1 Task) */}
      {/* ========================================================= */}
      <section
        style={{
          background: "linear-gradient(135deg, rgba(30, 41, 59, 0.8), rgba(15, 23, 42, 0.9))",
          backdropFilter: "blur(16px)",
          border: "1px solid rgba(99, 102, 241, 0.3)",
          borderRadius: "16px",
          padding: "1.75rem",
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
            width: "160px",
            height: "160px",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(99, 102, 241, 0.25) 0%, transparent 70%)",
            pointerEvents: "none",
          }}
        />

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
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

            <h2 style={{ fontSize: "1.45rem", fontWeight: "800", color: "#F9FAFB", marginBottom: "0.4rem" }}>
              {activeScenario.domain_tag
                ? activeScenario.domain_tag.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())
                : "DACH Conversational Immersion"}
            </h2>
            <p style={{ color: "#9CA3AF", fontSize: "0.92rem", maxWidth: "680px", lineHeight: "1.5" }}>
              {activeScenario.scenario_premise}
            </p>
          </div>

          {/* 1-Click Primary Start Button */}
          <button
            onClick={onStartScenario}
            style={{
              background: "linear-gradient(135deg, #4F46E5, #10B981)",
              border: "none",
              borderRadius: "12px",
              color: "#ffffff",
              fontWeight: "700",
              fontSize: "1rem",
              padding: "0.9rem 1.75rem",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "0.6rem",
              boxShadow: "0 4px 20px rgba(99, 102, 241, 0.45)",
              transition: "transform 0.15s ease, box-shadow 0.15s ease",
            }}
          >
            <span>▶</span>
            <span>Start 6-Turn Workout</span>
          </button>
        </div>

        {/* Quick Parameters Tags */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1.25rem", borderTop: "1px solid rgba(255, 255, 255, 0.06)", paddingTop: "1rem" }}>
          <div style={{ fontSize: "0.8rem", color: "#D1D5DB", display: "flex", alignItems: "center", gap: "0.35rem" }}>
            <span style={{ color: "#6366F1" }}>🎯 Focus:</span>
            <span>{activeScenario.target_grammar_concepts.join(", ") || "Satzklammer & Akkusativ"}</span>
          </div>
          <div style={{ fontSize: "0.8rem", color: "#D1D5DB", display: "flex", alignItems: "center", gap: "0.35rem" }}>
            <span style={{ color: "#10B981" }}>✨ Target Lexicon:</span>
            <span>{activeScenario.target_vocabulary.slice(0, 3).join(", ") || "3 items"}</span>
          </div>
          <div style={{ fontSize: "0.8rem", color: "#D1D5DB", display: "flex", alignItems: "center", gap: "0.35rem" }}>
            <span style={{ color: "#F59E0B" }}>⏱️ Structure:</span>
            <span>6 Alternating Turns (VAKT MSLT)</span>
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
      {/* ZONE 3: ACTIVE LEXICON SUMMARY & QUICK ACTION CARDS       */}
      {/* ========================================================= */}
      <section
        style={{
          background: "rgba(17, 24, 39, 0.75)",
          backdropFilter: "blur(16px)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "16px",
          padding: "1.5rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1.25rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "2rem", flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: "0.75rem", color: "#9CA3AF", textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Active Lexicon
            </div>
            <div style={{ fontSize: "1.5rem", fontWeight: "800", color: "#F9FAFB", marginTop: "0.15rem" }}>
              {masteredVocabCount + learningVocabCount} <span style={{ fontSize: "0.85rem", fontWeight: "500", color: "#9CA3AF" }}>Words</span>
            </div>
          </div>

          <div style={{ display: "flex", gap: "1.5rem" }}>
            <div>
              <div style={{ fontSize: "0.75rem", color: "#10B981", fontWeight: "600" }}>● Mastered</div>
              <div style={{ fontSize: "1.1rem", fontWeight: "700", color: "#F9FAFB" }}>{masteredVocabCount}</div>
            </div>
            <div>
              <div style={{ fontSize: "0.75rem", color: "#F59E0B", fontWeight: "600" }}>● Learning</div>
              <div style={{ fontSize: "1.1rem", fontWeight: "700", color: "#F9FAFB" }}>{learningVocabCount}</div>
            </div>
            <div>
              <div style={{ fontSize: "0.75rem", color: "#EF4444", fontWeight: "600" }}>● Due for Review</div>
              <div style={{ fontSize: "1.1rem", fontWeight: "700", color: "#F9FAFB" }}>{dueCardsCount}</div>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <button
            onClick={onOpenFlashcards}
            style={{
              background: dueCardsCount > 0 ? "rgba(239, 68, 68, 0.2)" : "rgba(255, 255, 255, 0.06)",
              border: `1px solid ${dueCardsCount > 0 ? "rgba(239, 68, 68, 0.4)" : "rgba(255, 255, 255, 0.1)"}`,
              color: dueCardsCount > 0 ? "#FCA5A5" : "#E5E7EB",
              padding: "0.6rem 1.1rem",
              borderRadius: "10px",
              fontSize: "0.85rem",
              fontWeight: "600",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "0.45rem",
            }}
          >
            <span>📖</span>
            <span>Review Flashcards ({dueCardsCount})</span>
          </button>

          <button
            onClick={onOpenSandbox}
            style={{
              background: "rgba(99, 102, 241, 0.15)",
              border: "1px solid rgba(99, 102, 241, 0.3)",
              color: "#A5B4FC",
              padding: "0.6rem 1.1rem",
              borderRadius: "10px",
              fontSize: "0.85rem",
              fontWeight: "600",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "0.45rem",
            }}
          >
            <span>🎙️</span>
            <span>DACH Roleplay Sandbox</span>
          </button>
        </div>
      </section>

    </div>
  );
}
