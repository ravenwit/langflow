"use client";

import React, { useState, useEffect } from "react";
import type { DialogueTurn, WordCard } from "@/lib/scenario/types";
import { analyzeGermanConstituent } from "@/lib/delivery/breakdown";

interface AnalyticBreakdownStateProps {
  turn: DialogueTurn;
  onComplete: () => void;
}

export const AnalyticBreakdownState: React.FC<AnalyticBreakdownStateProps> = ({
  turn,
  onComplete,
}) => {
  const [selectedPartIndex, setSelectedPartIndex] = useState<number>(0);
  const [isAutoTouring, setIsAutoTouring] = useState<boolean>(false);

  // Extract or dynamically enrich tokens with rich linguistic data
  const rawWords = (turn.text_de || "").split(/\s+/).filter(Boolean);
  const parts: WordCard[] = (turn.word_card_set && turn.word_card_set.length > 0
    ? turn.word_card_set
    : turn.annotated_parts && turn.annotated_parts.length > 0
    ? turn.annotated_parts.map((p, idx) => ({
        word_de: p.text,
        grammatical_role: p.grammatical_role,
        correct_position: idx,
        lemma_de: p.lemma_de,
        meaning_l1: p.meaning_l1,
        part_of_speech: p.part_of_speech,
        morphology: p.morphology,
        rule_explanation: p.rule_explanation,
      }))
    : rawWords.map((w, idx) => analyzeGermanConstituent(w, idx, rawWords, turn.text_de))
  ).map((part, idx) => {
    const analysis = analyzeGermanConstituent(part.word_de, idx, rawWords, turn.text_de);
    return {
      word_de: part.word_de,
      grammatical_role: part.grammatical_role && part.grammatical_role !== "WORD" && part.grammatical_role !== "UNKNOWN"
        ? part.grammatical_role
        : analysis.grammatical_role,
      correct_position: typeof part.correct_position === "number" ? part.correct_position : idx,
      lemma_de: part.lemma_de || analysis.lemma_de,
      meaning_l1: part.meaning_l1 || analysis.meaning_l1,
      part_of_speech: part.part_of_speech || analysis.part_of_speech,
      morphology: part.morphology || analysis.morphology,
      rule_explanation: part.rule_explanation || analysis.rule_explanation,
    };
  });

  const activePart = parts[selectedPartIndex] || parts[0];

  // Auto-tour animation per Blueprint Section 7.3 (1.5s per constituent)
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isAutoTouring) {
      timer = setTimeout(() => {
        setSelectedPartIndex((prev) => {
          if (prev + 1 < parts.length) {
            return prev + 1;
          } else {
            setIsAutoTouring(false);
            return prev;
          }
        });
      }, 1500);
    }
    return () => clearTimeout(timer);
  }, [isAutoTouring, selectedPartIndex, parts.length]);

  const toggleAutoTour = () => {
    if (!isAutoTouring) {
      setSelectedPartIndex(0);
      setIsAutoTouring(true);
    } else {
      setIsAutoTouring(false);
    }
  };

  const playSingleWordSpeech = (word: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = "de-DE";
      utterance.rate = 0.85;
      window.speechSynthesis.speak(utterance);
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role.toUpperCase()) {
      case "SUBJ":
      case "DEM-PRON":
        return { bg: "rgba(6, 182, 212, 0.18)", text: "var(--accent-cyan)", border: "rgba(6, 182, 212, 0.4)" };
      case "VERB":
      case "COPULA-VERB":
      case "VERB-PART":
      case "VERB-INF":
        return { bg: "rgba(99, 102, 241, 0.18)", text: "var(--accent-primary)", border: "rgba(99, 102, 241, 0.4)" };
      case "PRED-ADJ":
      case "ADJ-ATTR":
        return { bg: "rgba(16, 185, 129, 0.18)", text: "var(--accent-emerald)", border: "rgba(16, 185, 129, 0.4)" };
      case "AKK-OBJ":
      case "DAT-OBJ":
      case "NOUN-OBJ":
      case "PREP-OBJ":
        return { bg: "rgba(245, 158, 11, 0.18)", text: "#fbbf24", border: "rgba(245, 158, 11, 0.4)" };
      case "PREP":
      case "PREP-ART":
        return { bg: "rgba(244, 63, 94, 0.18)", text: "var(--accent-rose)", border: "rgba(244, 63, 94, 0.4)" };
      default:
        return { bg: "rgba(148, 163, 184, 0.15)", text: "#cbd5e1", border: "rgba(148, 163, 184, 0.3)" };
    }
  };

  return (
    <div className="glass-panel-elevated" style={{ padding: "2.5rem", maxWidth: "900px", margin: "0 auto" }}>
      
      {/* Title & Phase Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <span style={{ fontSize: "0.75rem", textTransform: "uppercase", color: "var(--accent-cyan)", letterSpacing: "1px", fontWeight: "700" }}>
            Direct Instruction: Analytic Phase (MSLT Layer)
          </span>
          <h2 style={{ fontSize: "1.5rem", fontWeight: "700", color: "#ffffff", marginTop: "0.2rem" }}>
            Syntactic Deconstruction & Grammar Breakdown
          </h2>
          <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
            Deep-dive linguistic analysis: Base lemmas, English meanings, parts of speech, and case mechanics.
          </p>
        </div>
        
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <button
            onClick={toggleAutoTour}
            style={{
              background: isAutoTouring ? "rgba(244, 63, 94, 0.2)" : "rgba(255, 255, 255, 0.08)",
              border: isAutoTouring ? "1px solid var(--accent-rose)" : "1px solid var(--border-color)",
              color: isAutoTouring ? "var(--accent-rose)" : "#ffffff",
              padding: "0.4rem 0.9rem",
              borderRadius: "8px",
              fontSize: "0.8rem",
              fontWeight: "600",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "0.4rem"
            }}
          >
            {isAutoTouring ? "⏸ Pause Tour" : "▶ Auto-Step Tour (1.5s)"}
          </button>
          
          <span style={{
            background: "rgba(6, 182, 212, 0.2)",
            color: "var(--accent-cyan)",
            padding: "0.4rem 0.85rem",
            borderRadius: "8px",
            fontSize: "0.85rem",
            fontWeight: "600"
          }}>
            Analytic ➔ Synthetic
          </span>
        </div>
      </div>

      {/* Full Sentence Context Banner */}
      <div style={{
        background: "rgba(0, 0, 0, 0.4)",
        border: "1px solid var(--border-color)",
        borderRadius: "14px",
        padding: "1.25rem 1.5rem",
        marginBottom: "1.5rem"
      }}>
        <div style={{ fontSize: "0.75rem", textTransform: "uppercase", color: "var(--accent-primary)", fontWeight: "700", letterSpacing: "0.5px", marginBottom: "0.3rem" }}>
          Target Sentence in Context
        </div>
        <div style={{ fontSize: "1.25rem", fontWeight: "600", color: "#ffffff", lineHeight: "1.5" }}>
          {rawWords.map((word, idx) => {
            const isWordActive = idx === selectedPartIndex;
            return (
              <span
                key={idx}
                onClick={() => setSelectedPartIndex(idx)}
                style={{
                  display: "inline-block",
                  margin: "0 0.2rem",
                  padding: "0.1rem 0.35rem",
                  borderRadius: "6px",
                  cursor: "pointer",
                  background: isWordActive ? "rgba(99, 102, 241, 0.3)" : "transparent",
                  color: isWordActive ? "var(--accent-cyan)" : "#ffffff",
                  borderBottom: isWordActive ? "2px solid var(--accent-cyan)" : "2px solid transparent",
                  transition: "all 0.15s ease"
                }}
              >
                {word}
              </span>
            );
          })}
        </div>
        {turn.text_l1 && (
          <div style={{ fontSize: "0.95rem", color: "var(--text-muted)", fontStyle: "italic", marginTop: "0.4rem" }}>
            "{turn.text_l1}"
          </div>
        )}
      </div>

      {/* Interactive Constituent Token Ribbon */}
      <div style={{
        background: "rgba(0,0,0,0.3)",
        border: "1px solid var(--border-color)",
        borderRadius: "16px",
        padding: "1.5rem",
        marginBottom: "1.5rem",
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: "0.75rem"
      }}>
        {parts.map((part, idx) => {
          const isSelected = selectedPartIndex === idx;
          const badgeStyle = getRoleBadgeColor(part.grammatical_role);
          return (
            <button
              key={idx}
              onClick={() => {
                setSelectedPartIndex(idx);
                setIsAutoTouring(false);
              }}
              style={{
                background: isSelected ? "rgba(99, 102, 241, 0.35)" : "rgba(255,255,255,0.04)",
                border: isSelected ? "2px solid var(--accent-primary)" : `1px solid ${badgeStyle.border}`,
                borderRadius: "12px",
                padding: "0.75rem 1rem",
                textAlign: "center",
                cursor: "pointer",
                transition: "all 0.2s ease",
                minWidth: "90px",
                boxShadow: isSelected ? "0 0 16px rgba(99, 102, 241, 0.4)" : "none",
                transform: isSelected ? "scale(1.05)" : "scale(1)"
              }}
            >
              <div style={{
                fontSize: "0.65rem",
                fontWeight: "800",
                color: badgeStyle.text,
                textTransform: "uppercase",
                marginBottom: "0.2rem",
                letterSpacing: "0.5px"
              }}>
                {part.grammatical_role}
              </div>
              <div style={{ fontSize: "1.15rem", fontWeight: "700", color: "#ffffff", marginBottom: "0.15rem" }}>
                {part.word_de}
              </div>
              <div style={{ fontSize: "0.75rem", color: isSelected ? "#e2e8f0" : "var(--text-muted)" }}>
                {part.meaning_l1 || "—"}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Constituent Deep-Dive Linguistic Card */}
      {activePart && (
        <div style={{
          background: "linear-gradient(145deg, rgba(99, 102, 241, 0.12), rgba(6, 182, 212, 0.08))",
          border: "1px solid rgba(99, 102, 241, 0.35)",
          borderRadius: "16px",
          padding: "1.75rem",
          marginBottom: "2rem"
        }}>
          
          {/* Header Row with German word, Meaning, and Pronunciation */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem", flexWrap: "wrap", gap: "0.75rem" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <span style={{ fontSize: "1.8rem", fontWeight: "800", color: "#ffffff" }}>
                  {activePart.word_de}
                </span>
                <span style={{
                  background: "rgba(255, 255, 255, 0.1)",
                  color: "var(--accent-cyan)",
                  padding: "0.2rem 0.6rem",
                  borderRadius: "6px",
                  fontSize: "0.8rem",
                  fontWeight: "700"
                }}>
                  {activePart.grammatical_role}
                </span>
                <button
                  onClick={() => playSingleWordSpeech(activePart.word_de)}
                  title="Listen to pronunciation"
                  style={{
                    background: "rgba(99, 102, 241, 0.25)",
                    border: "1px solid var(--accent-primary)",
                    borderRadius: "50%",
                    width: "32px",
                    height: "32px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#ffffff",
                    cursor: "pointer",
                    fontSize: "0.9rem"
                  }}
                >
                  🔊
                </button>
              </div>
              <div style={{ fontSize: "1.05rem", color: "#e2e8f0", marginTop: "0.25rem" }}>
                Meaning (L1): <strong style={{ color: "var(--accent-emerald)" }}>{activePart.meaning_l1}</strong>
              </div>
            </div>

            <div style={{ textAlign: "right" }}>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700" }}>
                Constituent Position
              </span>
              <div style={{ fontSize: "1.1rem", fontWeight: "700", color: "#ffffff" }}>
                Word {selectedPartIndex + 1} of {parts.length}
              </div>
            </div>
          </div>

          {/* 4-Pillar Morphosyntactic Grid */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "1rem",
            marginBottom: "1.5rem"
          }}>
            
            {/* Pillar 1: Base Lemma */}
            <div style={{ background: "rgba(0,0,0,0.3)", padding: "1rem", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700", marginBottom: "0.25rem" }}>
                Base Lemma (Dictionary Form)
              </div>
              <div style={{ fontSize: "1.1rem", fontWeight: "700", color: "var(--accent-cyan)" }}>
                {activePart.lemma_de || activePart.word_de}
              </div>
            </div>

            {/* Pillar 2: Part of Speech */}
            <div style={{ background: "rgba(0,0,0,0.3)", padding: "1rem", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700", marginBottom: "0.25rem" }}>
                Part of Speech
              </div>
              <div style={{ fontSize: "1rem", fontWeight: "700", color: "#ffffff" }}>
                {activePart.part_of_speech || "Word Class"}
              </div>
            </div>

            {/* Pillar 3: Syntactic Role */}
            <div style={{ background: "rgba(0,0,0,0.3)", padding: "1rem", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700", marginBottom: "0.25rem" }}>
                Syntactic Role
              </div>
              <div style={{ fontSize: "1rem", fontWeight: "700", color: "var(--accent-primary)" }}>
                {activePart.grammatical_role}
              </div>
            </div>

            {/* Pillar 4: Morphology & Case */}
            <div style={{ background: "rgba(0,0,0,0.3)", padding: "1rem", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700", marginBottom: "0.25rem" }}>
                Morphology / Inflection
              </div>
              <div style={{ fontSize: "0.95rem", fontWeight: "600", color: "#fbbf24" }}>
                {activePart.morphology || "Standard Form"}
              </div>
            </div>

          </div>

          {/* Explicit Linguistic Rule & Case Breakdown */}
          <div style={{
            background: "rgba(0, 0, 0, 0.4)",
            border: "1px solid rgba(99, 102, 241, 0.25)",
            borderRadius: "12px",
            padding: "1.25rem"
          }}>
            <div style={{ fontSize: "0.75rem", color: "var(--accent-primary)", textTransform: "uppercase", fontWeight: "700", marginBottom: "0.4rem", letterSpacing: "0.5px" }}>
              📖 Linguistic Rule & Grammar Breakdown
            </div>
            <p style={{ fontSize: "0.95rem", color: "#f8fafc", lineHeight: "1.6", margin: 0 }}>
              {activePart.rule_explanation ||
                "Functions in German sentence syntax according to standard word order and agreement rules."}
            </p>
          </div>

        </div>
      )}

      {/* Synthetic Phase Proceed Button */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
        <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
          Next: Reconstruct this sentence kinesthetically in the Synthetic Phase.
        </div>

        <button
          onClick={onComplete}
          style={{
            padding: "0.85rem 2.25rem",
            borderRadius: "12px",
            background: "linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))",
            border: "none",
            color: "#ffffff",
            fontWeight: "700",
            fontSize: "1rem",
            cursor: "pointer",
            boxShadow: "var(--shadow-glow)",
            display: "flex",
            alignItems: "center",
            gap: "0.5rem"
          }}
        >
          <span>Proceed to Kinesthetic Practice →</span>
        </button>
      </div>

    </div>
  );
};

