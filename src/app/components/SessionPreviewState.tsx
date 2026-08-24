"use client";

import React from "react";
import type { Scenario } from "@/lib/scenario/types";

interface SessionPreviewStateProps {
  scenario: Scenario;
  fallbackUsed?: boolean;
  onConfirmReady: () => void;
  onRegenerateScenario?: () => void;
  onOpenSettings?: () => void;
}

export const SessionPreviewState: React.FC<SessionPreviewStateProps> = ({
  scenario,
  fallbackUsed = true,
  onConfirmReady,
  onRegenerateScenario,
  onOpenSettings,
}) => {
  return (
    <div className="glass-panel-elevated" style={{ padding: "2.5rem", maxWidth: "800px", margin: "0 auto" }}>
      
      {/* Fallback / Live AI Mode Banner */}
      {fallbackUsed ? (
        <div style={{
          background: "rgba(245, 158, 11, 0.12)",
          border: "1px solid var(--accent-amber)",
          borderRadius: "12px",
          padding: "0.85rem 1.25rem",
          marginBottom: "1.5rem",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "0.75rem"
        }}>
          <div style={{ display: "flex", gap: "0.75rem", alignItems: "flex-start" }}>
            <span style={{ fontSize: "1.3rem" }}>⚠️</span>
            <div>
              <div style={{ fontWeight: "700", color: "#fbbf24", fontSize: "0.9rem" }}>
                Default Fallback Scenario Active (Static CEFR Template)
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                Running in offline fallback mode. If you added a key in Settings or .env.local, click <strong>Regenerate</strong> below to fetch a dynamic scenario from Gemini.
              </div>
              <div style={{ marginTop: "0.6rem", display: "flex", gap: "0.5rem" }}>
                {onRegenerateScenario && (
                  <button
                    onClick={onRegenerateScenario}
                    style={{
                      background: "var(--accent-primary)",
                      border: "none",
                      color: "#ffffff",
                      padding: "0.35rem 0.85rem",
                      borderRadius: "6px",
                      fontSize: "0.75rem",
                      fontWeight: "700",
                      cursor: "pointer"
                    }}
                  >
                    ⚡ Regenerate with Live AI
                  </button>
                )}
                {onOpenSettings && (
                  <button
                    onClick={onOpenSettings}
                    style={{
                      background: "rgba(255, 255, 255, 0.1)",
                      border: "1px solid var(--border-color)",
                      color: "#ffffff",
                      padding: "0.35rem 0.85rem",
                      borderRadius: "6px",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      cursor: "pointer"
                    }}
                  >
                    ⚙️ Settings
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div style={{
          background: "rgba(99, 102, 241, 0.15)",
          border: "1px solid var(--accent-primary)",
          borderRadius: "12px",
          padding: "0.85rem 1.25rem",
          marginBottom: "1.5rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.75rem"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <span style={{ fontSize: "1.3rem" }}>⚡</span>
            <div>
              <div style={{ fontWeight: "700", color: "#a5b4fc", fontSize: "0.9rem" }}>
                Dynamic AI Scenario Generated
              </div>
              <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                Tailored dynamically to your domain interests, CEFR level, and spaced repetition review queue.
              </div>
            </div>
          </div>
          {onRegenerateScenario && (
            <button
              onClick={onRegenerateScenario}
              style={{
                background: "rgba(255, 255, 255, 0.1)",
                border: "1px solid var(--border-color)",
                color: "#ffffff",
                padding: "0.35rem 0.75rem",
                borderRadius: "6px",
                fontSize: "0.75rem",
                cursor: "pointer",
                whiteSpace: "nowrap"
              }}
            >
              🔄 Regenerate
            </button>
          )}
        </div>
      )}

      {/* Header Banner */}
      <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "1.5rem" }}>
        <div style={{
          width: "48px",
          height: "48px",
          borderRadius: "12px",
          background: "rgba(99, 102, 241, 0.2)",
          border: "1px solid var(--accent-primary)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "1.5rem"
        }}>
          🎯
        </div>
        <div>
          <span style={{ fontSize: "0.75rem", textTransform: "uppercase", color: "var(--accent-primary)", letterSpacing: "1px", fontWeight: "700" }}>
            Session Scenario Preview
          </span>
          <h2 style={{ fontSize: "1.5rem", fontWeight: "700", color: "#ffffff" }}>
            {scenario.domain_tag.replace(/_/g, " ")} — {scenario.context_tag.replace(/_/g, " ")}
          </h2>
        </div>
      </div>

      {/* Premise Box */}
      <div style={{
        background: "rgba(0,0,0,0.3)",
        border: "1px solid var(--border-color)",
        borderRadius: "14px",
        padding: "1.25rem",
        marginBottom: "1.5rem"
      }}>
        <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", textTransform: "uppercase", marginBottom: "0.4rem" }}>
          Scenario Context Premise
        </div>
        <p style={{ fontSize: "1.05rem", color: "#ffffff", lineHeight: "1.6" }}>
          {scenario.scenario_premise}
        </p>
        {scenario.scenario_premise_l1 && (
          <p style={{ fontSize: "0.9rem", color: "var(--text-muted)", marginTop: "0.5rem", fontStyle: "italic" }}>
            "{scenario.scenario_premise_l1}"
          </p>
        )}
      </div>

      {/* Target Concepts Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        
        <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid var(--border-color)", padding: "1rem", borderRadius: "12px" }}>
          <div style={{ fontSize: "0.8rem", color: "var(--accent-cyan)", fontWeight: "700", textTransform: "uppercase", marginBottom: "0.5rem" }}>
            Target Grammar Focus
          </div>
          <ul style={{ listStyle: "none", display: "grid", gap: "0.4rem" }}>
            {scenario.target_grammar_concepts.map((id, idx) => (
              <li key={idx} style={{ fontSize: "0.9rem", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span style={{ color: "var(--accent-cyan)" }}>•</span> Grammar Rule Focus #{idx + 1}
              </li>
            ))}
          </ul>
        </div>

        <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid var(--border-color)", padding: "1rem", borderRadius: "12px" }}>
          <div style={{ fontSize: "0.8rem", color: "var(--accent-emerald)", fontWeight: "700", textTransform: "uppercase", marginBottom: "0.5rem" }}>
            Target Vocabulary Set
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
            {scenario.target_vocabulary.map((w, idx) => (
              <span key={idx} style={{
                background: "rgba(16, 185, 129, 0.15)",
                border: "1px solid rgba(16, 185, 129, 0.3)",
                color: "#6ee7b7",
                padding: "0.2rem 0.5rem",
                borderRadius: "6px",
                fontSize: "0.85rem",
                fontWeight: "500"
              }}>
                {w}
              </span>
            ))}
          </div>
        </div>

      </div>

      {/* Anti-Anxiety Assurance Prompt */}
      <div style={{
        background: "rgba(245, 158, 11, 0.1)",
        border: "1px solid rgba(245, 158, 11, 0.3)",
        padding: "1rem 1.25rem",
        borderRadius: "12px",
        marginBottom: "2rem",
        display: "flex",
        alignItems: "center",
        gap: "1rem"
      }}>
        <div style={{ fontSize: "1.5rem" }}>🛡️</div>
        <div style={{ fontSize: "0.9rem", color: "#fde047", lineHeight: "1.4" }}>
          <strong>Anti-Anxiety Assurance:</strong> There are no high-stakes oral demands. All spoken tasks follow visual preparation, and English code-switching is explicitly welcomed if you encounter a missing word!
        </div>
      </div>

      {/* Start Button */}
      <div style={{ textAlign: "center" }}>
        <button
          onClick={onConfirmReady}
          className="animate-pulse-glow"
          style={{
            padding: "1rem 2.5rem",
            fontSize: "1.1rem",
            fontWeight: "800",
            borderRadius: "14px",
            background: "linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))",
            border: "none",
            color: "#ffffff",
            cursor: "pointer",
            letterSpacing: "0.5px"
          }}
        >
          Begin Scenario Session →
        </button>
      </div>

    </div>
  );
};
