"use client";

import React, { useState } from "react";

interface KinestheticClassificationStateProps {
  onComplete: () => void;
}

const CASE_HINTS: Record<string, string> = {
  "der Mann": "Nominativ (Subject): 'der Mann' is the masculine nominative subject form.",
  "den Hund": "Akkusativ (Direct Object): Masculine 'der Hund' changes to 'den Hund' in Akkusativ.",
  "dem Kind": "Dativ (Indirect Object): Neuter 'das Kind' takes the 'dem' article marker in Dativ.",
  "die Frau": "Nominativ (Subject): 'die Frau' is the feminine nominative subject.",
  "einen Brief": "Akkusativ (Direct Object): Masculine 'ein Brief' takes the accusative marker '-en' ('einen Brief').",
};

export const KinestheticClassificationState: React.FC<KinestheticClassificationStateProps> = ({
  onComplete,
}) => {
  const categories = ["Nominativ", "Akkusativ", "Dativ"];

  const [tokens, setTokens] = useState([
    { id: 1, word: "der Mann", category: "Nominativ" },
    { id: 2, word: "den Hund", category: "Akkusativ" },
    { id: 3, word: "dem Kind", category: "Dativ" },
    { id: 4, word: "die Frau", category: "Nominativ" },
    { id: 5, word: "einen Brief", category: "Akkusativ" },
  ]);

  const [classified, setClassified] = useState<Record<string, string[]>>({
    Nominativ: [],
    Akkusativ: [],
    Dativ: [],
  });

  const [selectedToken, setSelectedToken] = useState<typeof tokens[0] | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [wrongBin, setWrongBin] = useState<string | null>(null);

  const handlePlaceInBin = (bin: string) => {
    if (!selectedToken) return;

    if (selectedToken.category === bin) {
      // Correct classification
      const nextClassified = { ...classified };
      nextClassified[bin] = [...(nextClassified[bin] || []), selectedToken.word];
      setClassified(nextClassified);

      const nextTokens = tokens.filter((t) => t.id !== selectedToken.id);
      setTokens(nextTokens);
      setSelectedToken(null);
      setWrongBin(null);
      setFeedbackMessage({
        text: `✓ Richtig! "${selectedToken.word}" is correctly placed in ${bin}.`,
        isError: false,
      });

      if (nextTokens.length === 0) {
        setTimeout(() => {
          onComplete();
        }, 1200);
      }
    } else {
      // Incorrect classification
      setWrongBin(bin);
      const hint = CASE_HINTS[selectedToken.word] || `"${selectedToken.word}" belongs in ${selectedToken.category}, not ${bin}.`;
      setFeedbackMessage({
        text: `✕ Nicht ganz: ${hint}`,
        isError: true,
      });
    }
  };

  return (
    <div className="glass-panel-elevated" style={{ padding: "2.5rem", maxWidth: "850px", margin: "0 auto" }}>
      
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <div>
          <span style={{ fontSize: "0.75rem", textTransform: "uppercase", color: "var(--accent-cyan)", letterSpacing: "1px", fontWeight: "700" }}>
            TPR Kinesthetic Classification Canvas
          </span>
          <h2 style={{ fontSize: "1.5rem", fontWeight: "700", color: "#ffffff" }}>
            Grammatical Case Sorting Task (MSLT / VAKT)
          </h2>
        </div>
      </div>

      <p style={{ color: "var(--text-muted)", fontSize: "0.95rem", marginBottom: "1.5rem" }}>
        Select a word token below, then tap its target grammatical case bin (Nominativ, Akkusativ, or Dativ).
      </p>

      {/* Word Tokens Pool */}
      <div style={{
        background: "rgba(0,0,0,0.3)",
        border: "1px solid var(--border-color)",
        borderRadius: "14px",
        padding: "1.25rem",
        marginBottom: "1.25rem",
        display: "flex",
        flexWrap: "wrap",
        gap: "0.75rem",
        justifyContent: "center",
        minHeight: "70px",
        alignItems: "center"
      }}>
        {tokens.length > 0 ? (
          tokens.map((t) => {
            const isSelected = selectedToken?.id === t.id;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setSelectedToken(t);
                  setWrongBin(null);
                  setFeedbackMessage(null);
                }}
                className="word-card"
                style={{
                  border: isSelected ? "2px solid var(--accent-primary)" : "1px solid var(--border-color)",
                  background: isSelected ? "rgba(99, 102, 241, 0.35)" : "rgba(30, 41, 59, 0.9)",
                  boxShadow: isSelected ? "0 0 15px rgba(99, 102, 241, 0.5)" : "none",
                  transform: isSelected ? "scale(1.06)" : "scale(1)",
                  cursor: "pointer"
                }}
              >
                {t.word}
              </button>
            );
          })
        ) : (
          <div style={{ color: "var(--accent-emerald)", fontWeight: "700", padding: "0.5rem" }}>
            ✓ All tokens successfully classified into their German case roles!
          </div>
        )}
      </div>

      {/* Educational Feedback Banner */}
      {feedbackMessage && (
        <div style={{
          padding: "0.75rem 1.25rem",
          borderRadius: "10px",
          marginBottom: "1.25rem",
          fontSize: "0.9rem",
          fontWeight: "600",
          background: feedbackMessage.isError ? "rgba(244, 63, 94, 0.15)" : "rgba(16, 185, 129, 0.15)",
          border: feedbackMessage.isError ? "1px solid var(--accent-rose)" : "1px solid var(--accent-emerald)",
          color: feedbackMessage.isError ? "#fecdd3" : "#6ee7b7",
          display: "flex",
          alignItems: "center",
          gap: "0.5rem"
        }}>
          {feedbackMessage.text}
        </div>
      )}

      {/* Category Bins */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "1rem" }}>
        {categories.map((cat) => {
          const isWrong = wrongBin === cat;
          return (
            <div
              key={cat}
              onClick={() => handlePlaceInBin(cat)}
              style={{
                background: isWrong ? "rgba(244, 63, 94, 0.1)" : "rgba(255,255,255,0.04)",
                border: isWrong
                  ? "2px solid var(--accent-rose)"
                  : selectedToken
                  ? "2px dashed var(--accent-primary)"
                  : "1px solid var(--border-color)",
                borderRadius: "14px",
                padding: "1.25rem",
                minHeight: "150px",
                cursor: selectedToken ? "pointer" : "default",
                transition: "all 0.2s ease"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                <span style={{ fontSize: "0.85rem", fontWeight: "800", color: "var(--accent-cyan)", textTransform: "uppercase" }}>
                  [{cat} Bin]
                </span>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                  {cat === "Nominativ" ? "Subject" : cat === "Akkusativ" ? "Direct Object" : "Indirect Object"}
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                {classified[cat].map((word, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: "rgba(16, 185, 129, 0.15)",
                      border: "1px solid rgba(16, 185, 129, 0.3)",
                      color: "#6ee7b7",
                      padding: "0.4rem 0.75rem",
                      borderRadius: "8px",
                      fontSize: "0.9rem",
                      fontWeight: "600"
                    }}
                  >
                    ✓ {word}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
};
