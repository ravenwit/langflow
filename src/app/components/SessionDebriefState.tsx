"use client";

import React from "react";

export interface SessionDebriefSummary {
  totalTurns: number;
  meanLatencyMs: number;
  accuracyPercentage?: number;
  wordsReviewed: number;
  newItemsLearned: number;
  newWords?: Array<{ word_de: string; meaning_l1: string; gender?: string }>;
  grammarConceptsPracticed: string[];
  recasts?: Array<{ incorrect?: string; recast: string; ruleNote?: string }>;
}

interface SessionDebriefStateProps {
  summary?: SessionDebriefSummary;
  onStartNextSession?: () => void;
  onExit: () => void;
}

export const SessionDebriefState: React.FC<SessionDebriefStateProps> = ({
  summary = {
    totalTurns: 6,
    meanLatencyMs: 2250,
    accuracyPercentage: 92,
    wordsReviewed: 14,
    newItemsLearned: 2,
    newWords: [
      { word_de: "das Modell", meaning_l1: "the model", gender: "NEUT" },
      { word_de: "die Simulation", meaning_l1: "the simulation", gender: "FEM" },
    ],
    grammarConceptsPracticed: ["Satzklammer (Perfekt)", "Akkusativ Direct Object"],
    recasts: [
      {
        recast: "Ich habe die Simulation für das Modell gestartet.",
        ruleNote: "Perfekt auxiliary 'habe' in Pos 2, past participle 'gestartet' at the sentence end.",
      },
    ],
  },
  onStartNextSession,
  onExit,
}) => {
  const accuracy = summary.accuracyPercentage ?? 92;

  const getGenderColor = (gender?: string) => {
    switch (gender) {
      case "MASC":
        return "#3B82F6";
      case "FEM":
        return "#EF4444";
      case "NEUT":
        return "#10B981";
      case "PL":
        return "#8B5CF6";
      default:
        return "#6366F1";
    }
  };

  return (
    <div
      style={{
        background: "rgba(17, 24, 39, 0.85)",
        backdropFilter: "blur(20px)",
        border: "1px solid rgba(255, 255, 255, 0.1)",
        borderRadius: "20px",
        padding: "2.25rem",
        maxWidth: "840px",
        margin: "0 auto",
        boxShadow: "0 20px 50px rgba(0, 0, 0, 0.5)",
      }}
    >
      {/* Success Badge & Header */}
      <div style={{ textAlign: "center", marginBottom: "2rem" }}>
        <div
          style={{
            width: "68px",
            height: "68px",
            borderRadius: "50%",
            background: "linear-gradient(135deg, rgba(16, 185, 129, 0.25), rgba(99, 102, 241, 0.25))",
            border: "2px solid #10B981",
            margin: "0 auto 1rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "2rem",
            boxShadow: "0 0 24px rgba(16, 185, 129, 0.3)",
          }}
        >
          🏆
        </div>
        <h2 style={{ fontSize: "1.75rem", fontWeight: "800", color: "#F9FAFB", marginBottom: "0.3rem" }}>
          6-Turn Workout Complete!
        </h2>
        <p style={{ color: "#9CA3AF", fontSize: "0.95rem" }}>
          Epistemic traces persisted to Supabase and memory stability updated.
        </p>
      </div>

      {/* Grid Summary Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: "1rem",
          marginBottom: "1.75rem",
        }}
      >
        <div
          style={{
            background: "rgba(0, 0, 0, 0.3)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            padding: "1rem 1.25rem",
            borderRadius: "14px",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: "0.72rem", color: "#9CA3AF", textTransform: "uppercase", fontWeight: "700" }}>
            Accuracy
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: "800", color: "#10B981", marginTop: "0.2rem" }}>
            {accuracy}%
          </div>
        </div>

        <div
          style={{
            background: "rgba(0, 0, 0, 0.3)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            padding: "1rem 1.25rem",
            borderRadius: "14px",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: "0.72rem", color: "#9CA3AF", textTransform: "uppercase", fontWeight: "700" }}>
            Turns
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: "800", color: "#6366F1", marginTop: "0.2rem" }}>
            {summary.totalTurns} / 6
          </div>
        </div>

        <div
          style={{
            background: "rgba(0, 0, 0, 0.3)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            padding: "1rem 1.25rem",
            borderRadius: "14px",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: "0.72rem", color: "#9CA3AF", textTransform: "uppercase", fontWeight: "700" }}>
            Avg Latency
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: "800", color: "#06B6D4", marginTop: "0.2rem" }}>
            {summary.meanLatencyMs} ms
          </div>
        </div>

        <div
          style={{
            background: "rgba(0, 0, 0, 0.3)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            padding: "1rem 1.25rem",
            borderRadius: "14px",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: "0.72rem", color: "#9CA3AF", textTransform: "uppercase", fontWeight: "700" }}>
            New Lexicon
          </div>
          <div style={{ fontSize: "1.75rem", fontWeight: "800", color: "#F59E0B", marginTop: "0.2rem" }}>
            +{summary.newItemsLearned}
          </div>
        </div>
      </div>

      {/* Newly Introduced Lexicon Items */}
      {summary.newWords && summary.newWords.length > 0 && (
        <div
          style={{
            background: "rgba(255, 255, 255, 0.03)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: "14px",
            padding: "1.25rem",
            marginBottom: "1.25rem",
          }}
        >
          <div style={{ fontSize: "0.78rem", color: "#F59E0B", fontWeight: "700", textTransform: "uppercase", marginBottom: "0.75rem" }}>
            ✨ Newly Introduced Vocabulary (Krashen $i+1$)
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
            {summary.newWords.map((item, idx) => (
              <div
                key={idx}
                style={{
                  background: "rgba(0, 0, 0, 0.4)",
                  border: `1px solid ${getGenderColor(item.gender)}40`,
                  borderRadius: "8px",
                  padding: "0.5rem 0.85rem",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                }}
              >
                <span style={{ color: getGenderColor(item.gender), fontWeight: "700", fontSize: "0.92rem" }}>
                  {item.word_de}
                </span>
                <span style={{ color: "#9CA3AF", fontSize: "0.82rem" }}>— {item.meaning_l1}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Grammar Concepts Practiced */}
      <div
        style={{
          background: "rgba(255, 255, 255, 0.03)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "14px",
          padding: "1.25rem",
          marginBottom: "2rem",
        }}
      >
        <div style={{ fontSize: "0.78rem", color: "#818CF8", fontWeight: "700", textTransform: "uppercase", marginBottom: "0.75rem" }}>
          🎯 Grammar Concepts Practiced
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          {summary.grammarConceptsPracticed.map((c, idx) => (
            <span
              key={idx}
              style={{
                background: "rgba(99, 102, 241, 0.15)",
                border: "1px solid rgba(99, 102, 241, 0.35)",
                color: "#A5B4FC",
                padding: "0.3rem 0.75rem",
                borderRadius: "8px",
                fontSize: "0.85rem",
                fontWeight: "600",
              }}
            >
              ✓ {c}
            </span>
          ))}
        </div>
      </div>

      {/* Action CTA Buttons */}
      <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }}>
        {onStartNextSession && (
          <button
            onClick={onStartNextSession}
            style={{
              padding: "0.9rem 2rem",
              borderRadius: "12px",
              background: "linear-gradient(135deg, #4F46E5, #10B981)",
              border: "none",
              color: "#ffffff",
              fontWeight: "700",
              fontSize: "1rem",
              cursor: "pointer",
              boxShadow: "0 4px 20px rgba(99, 102, 241, 0.4)",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <span>▶</span>
            <span>Start Next Scenario (Krashen $i+1$)</span>
          </button>
        )}

        <button
          onClick={onExit}
          style={{
            padding: "0.9rem 1.75rem",
            borderRadius: "12px",
            background: "rgba(255, 255, 255, 0.08)",
            border: "1px solid rgba(255, 255, 255, 0.15)",
            color: "#E5E7EB",
            fontWeight: "600",
            fontSize: "0.95rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <span>⌂</span>
          <span>Return to Learning Hub</span>
        </button>
      </div>
    </div>
  );
};
