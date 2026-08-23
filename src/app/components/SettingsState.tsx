"use client";

import React, { useState } from "react";
import { ScaffoldingConfig } from "@/lib/scenario/types";
import { LLMConfig, LLMProviderType } from "@/lib/scenario/llmClient";

interface SettingsStateProps {
  scaffolding?: ScaffoldingConfig;
  ttsSpeed?: number;
  llmConfig?: LLMConfig;
  onUpdateScaffolding?: (newScaffolding: Partial<ScaffoldingConfig>) => void;
  onUpdateTtsSpeed?: (speed: number) => void;
  onUpdateLlmConfig?: (newConfig: LLMConfig) => void;
  onBack: () => void;
}

export const SettingsState: React.FC<SettingsStateProps> = ({
  scaffolding = {
    show_l1_translation: true,
    show_grammar_labels: true,
    word_cards_presorted: false,
    oral_prep_time_seconds: 20,
    codeswitching_invite_shown: true,
  },
  ttsSpeed = 0.85,
  llmConfig = { provider: "gemini", apiKey: "" },
  onUpdateScaffolding,
  onUpdateTtsSpeed,
  onUpdateLlmConfig,
  onBack,
}) => {
  const [provider, setProvider] = useState<LLMProviderType>(llmConfig.provider || "gemini");
  const [apiKey, setApiKey] = useState<string>(llmConfig.apiKey || "");
  const [savedBanner, setSavedBanner] = useState<boolean>(false);

  const handleSaveLlm = () => {
    if (onUpdateLlmConfig) {
      onUpdateLlmConfig({ provider, apiKey: apiKey.trim() });
    }
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const isLlmActive = Boolean(apiKey.trim());

  return (
    <div className="glass-panel-elevated" style={{ padding: "2.5rem", maxWidth: "760px", margin: "0 auto" }}>
      
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <div>
          <span style={{ fontSize: "0.75rem", textTransform: "uppercase", color: "var(--accent-primary)", letterSpacing: "1px", fontWeight: "700" }}>
            Configuration & Pipeline Controls
          </span>
          <h2 style={{ fontSize: "1.5rem", fontWeight: "700", color: "#ffffff" }}>
            Engine Settings & AI Scaffolding
          </h2>
        </div>
        <button
          onClick={onBack}
          style={{
            background: "transparent",
            border: "1px solid var(--border-color)",
            color: "#ffffff",
            padding: "0.4rem 0.8rem",
            borderRadius: "8px",
            fontSize: "0.85rem",
            cursor: "pointer"
          }}
        >
          ← Back to Dashboard
        </button>
      </div>

      {savedBanner && (
        <div style={{
          background: "rgba(16, 185, 129, 0.2)",
          border: "1px solid var(--accent-emerald)",
          borderRadius: "8px",
          padding: "0.75rem 1rem",
          marginBottom: "1.5rem",
          color: "#6ee7b7",
          fontSize: "0.85rem",
          fontWeight: "600"
        }}>
          ✓ LLM configuration updated successfully.
        </div>
      )}

      {/* LLM Engine Integration Card */}
      <div style={{
        background: isLlmActive ? "rgba(99, 102, 241, 0.1)" : "rgba(245, 158, 11, 0.08)",
        border: isLlmActive ? "1px solid var(--accent-primary)" : "1px solid var(--accent-amber)",
        borderRadius: "14px",
        padding: "1.5rem",
        marginBottom: "1.5rem"
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span style={{ fontSize: "1.2rem" }}>{isLlmActive ? "⚡" : "⚠️"}</span>
            <span style={{ fontWeight: "700", color: "#ffffff", fontSize: "1rem" }}>
              {isLlmActive ? "Live AI Pipeline Active" : "Default Mode Active (Static Fallbacks)"}
            </span>
          </div>
          <span style={{
            fontSize: "0.75rem",
            padding: "0.2rem 0.6rem",
            borderRadius: "6px",
            background: isLlmActive ? "rgba(99, 102, 241, 0.3)" : "rgba(245, 158, 11, 0.2)",
            color: isLlmActive ? "var(--accent-primary)" : "var(--accent-amber)",
            fontWeight: "700"
          }}>
            {isLlmActive ? "DYNAMIC LLM" : "DEFAULT TEMPLATES"}
          </span>
        </div>

        <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "1rem", lineHeight: "1.4" }}>
          {isLlmActive
            ? "Live LLM is generating unique CEFR dialogue scenarios, real-time grammar error detection, and warm conversational recasts."
            : "No API key configured. LangFlow is running in deterministic Default Fallback Mode using pre-built A1/A2 scenario templates and rule-based feedback."}
        </p>

        <div style={{ display: "grid", gap: "1rem" }}>
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.3rem", fontWeight: "600" }}>
              LLM Provider
            </label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as LLMProviderType)}
              style={{
                width: "100%",
                background: "rgba(0,0,0,0.5)",
                border: "1px solid var(--border-color)",
                color: "#ffffff",
                padding: "0.6rem 0.8rem",
                borderRadius: "8px",
                fontSize: "0.9rem"
              }}
            >
              <option value="gemini">Google Gemini (gemini-2.0-flash)</option>
              <option value="deepseek">DeepSeek AI (deepseek-chat)</option>
            </select>
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.3rem", fontWeight: "600" }}>
              API Key ({provider === "gemini" ? "Google AI Studio" : "DeepSeek Platform"})
            </label>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <input
                type="password"
                placeholder={provider === "gemini" ? "AIzaSy..." : "sk-..."}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                style={{
                  flex: 1,
                  background: "rgba(0,0,0,0.5)",
                  border: "1px solid var(--border-color)",
                  color: "#ffffff",
                  padding: "0.6rem 0.8rem",
                  borderRadius: "8px",
                  fontSize: "0.9rem"
                }}
              />
              <button
                onClick={handleSaveLlm}
                style={{
                  background: "var(--accent-primary)",
                  border: "none",
                  color: "#ffffff",
                  padding: "0.6rem 1.2rem",
                  borderRadius: "8px",
                  fontWeight: "700",
                  fontSize: "0.85rem",
                  cursor: "pointer"
                }}
              >
                Save Key
              </button>
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gap: "1.25rem" }}>
        
        {/* TTS Speed Slider */}
        <div style={{ background: "rgba(0,0,0,0.3)", padding: "1.25rem", borderRadius: "12px", border: "1px solid var(--border-color)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
            <label style={{ fontWeight: "600", color: "#ffffff" }}>Native German Audio Playback Speed</label>
            <span style={{ color: "var(--accent-primary)", fontWeight: "700" }}>{ttsSpeed}x</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="1.2"
            step="0.05"
            value={ttsSpeed}
            onChange={(e) => onUpdateTtsSpeed && onUpdateTtsSpeed(parseFloat(e.target.value))}
            style={{ width: "100%", accentColor: "var(--accent-primary)" }}
          />
        </div>

        {/* L1 Translation Toggle */}
        <label style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "rgba(0,0,0,0.3)",
          padding: "1.25rem",
          borderRadius: "12px",
          border: "1px solid var(--border-color)",
          cursor: "pointer"
        }}>
          <div>
            <div style={{ fontWeight: "600", color: "#ffffff" }}>Show L1 English Translations</div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Display English translations under German dialogue turns</div>
          </div>
          <input
            type="checkbox"
            checked={scaffolding.show_l1_translation}
            onChange={(e) => onUpdateScaffolding && onUpdateScaffolding({ show_l1_translation: e.target.checked })}
            style={{ width: "20px", height: "20px", accentColor: "var(--accent-primary)" }}
          />
        </label>

        {/* Grammar Labels Toggle */}
        <label style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "rgba(0,0,0,0.3)",
          padding: "1.25rem",
          borderRadius: "12px",
          border: "1px solid var(--border-color)",
          cursor: "pointer"
        }}>
          <div>
            <div style={{ fontWeight: "600", color: "#ffffff" }}>Show Grammatical Role Annotations</div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Display [SUBJ], [VERB], [AKK-OBJ] labels above words</div>
          </div>
          <input
            type="checkbox"
            checked={scaffolding.show_grammar_labels}
            onChange={(e) => onUpdateScaffolding && onUpdateScaffolding({ show_grammar_labels: e.target.checked })}
            style={{ width: "20px", height: "20px", accentColor: "var(--accent-cyan)" }}
          />
        </label>

        {/* Presorted Word Cards Toggle */}
        <label style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "rgba(0,0,0,0.3)",
          padding: "1.25rem",
          borderRadius: "12px",
          border: "1px solid var(--border-color)",
          cursor: "pointer"
        }}>
          <div>
            <div style={{ fontWeight: "600", color: "#ffffff" }}>Presorted Word Cards (High Scaffolding)</div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Pre-cluster kinesthetic word tiles by grammatical role</div>
          </div>
          <input
            type="checkbox"
            checked={scaffolding.word_cards_presorted}
            onChange={(e) => onUpdateScaffolding && onUpdateScaffolding({ word_cards_presorted: e.target.checked })}
            style={{ width: "20px", height: "20px", accentColor: "var(--accent-emerald)" }}
          />
        </label>

      </div>

    </div>
  );
};
