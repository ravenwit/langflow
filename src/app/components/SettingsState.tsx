"use client";

import React, { useState } from "react";
import type { ScaffoldingConfig } from "@/lib/scenario/types";
import type { LLMConfig, LLMProviderType } from "@/lib/scenario/llmClient";
import { getDefaultModelForProvider } from "@/lib/scenario/llmClient";
import { ModelComboBox } from "./ModelComboBox";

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
  llmConfig = { provider: "mistral", apiKey: "" },
  onUpdateScaffolding,
  onUpdateTtsSpeed,
  onUpdateLlmConfig,
  onBack,
}) => {
  const [provider, setProvider] = useState<LLMProviderType>(llmConfig.provider || "mistral");
  const [apiKey, setApiKey] = useState<string>(llmConfig.apiKey || "");
  const [model, setModel] = useState<string>(
    llmConfig.model || getDefaultModelForProvider(llmConfig.provider || "mistral")
  );
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [testStatus, setTestStatus] = useState<{ testing: boolean; result?: { ok: boolean; message: string; latencyMs?: number } }>({ testing: false });

  const handleProviderChange = (newProvider: LLMProviderType) => {
    setProvider(newProvider);
    setModel(getDefaultModelForProvider(newProvider));
    setTestStatus({ testing: false });
  };

  const handleSaveLlm = () => {
    if (onUpdateLlmConfig) {
      onUpdateLlmConfig({ provider, apiKey: apiKey.trim(), model: model.trim() });
    }
    setSavedBanner(`LLM configuration saved (${provider} / ${model.trim()}). Regenerating dynamic scenario...`);
    setTimeout(() => setSavedBanner(null), 4000);
  };

  const handleTestConnection = async () => {
    setTestStatus({ testing: true });
    try {
      const res = await fetch("/api/health/llm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          llm_config: { provider, apiKey: apiKey.trim(), model: model.trim() },
        }),
      });
      const data = await res.json();
      setTestStatus({ testing: false, result: data });
    } catch (err: any) {
      setTestStatus({ testing: false, result: { ok: false, message: err?.message || "Connection failed" } });
    }
  };

  const isLlmActive = Boolean(apiKey.trim());

  const getProviderInfo = (prov: LLMProviderType) => {
    switch (prov) {
      case "mistral":
        return {
          name: "Mistral AI (European Open/Frontier Models)",
          keyPlaceholder: "4DUS... or your Mistral API key",
          label: "Mistral AI API Key",
          badge: "MISTRAL AI",
          help: "Mistral AI provides frontier multilingual models with high German nuance and precise structured JSON output.",
        };
      case "groq":
        return {
          name: "Groq (Ultra Low-Latency LPU Engine)",
          keyPlaceholder: "gsk_... or your Groq API key",
          label: "Groq API Key",
          badge: "GROQ LPU",
          help: "Groq runs open models (Llama 3.3, Llama 3.1) with near-instant token generation for real-time speech evaluation.",
        };
      case "gemini":
        return {
          name: "Google Gemini (gemini-2.5-flash)",
          keyPlaceholder: "AIzaSy... or your Gemini API key",
          label: "Google AI Studio API Key",
          badge: "GOOGLE GEMINI",
          help: "Google Gemini offers multimodal understanding with generous free rate limits.",
        };
      case "deepseek":
        return {
          name: "DeepSeek AI (deepseek-chat)",
          keyPlaceholder: "sk-... or your DeepSeek API key",
          label: "DeepSeek Platform API Key",
          badge: "DEEPSEEK AI",
          help: "DeepSeek offers low-cost reasoning and conversational intelligence.",
        };
      case "openai":
        return {
          name: "OpenAI (GPT-4o, GPT-4o Mini)",
          keyPlaceholder: "sk-proj-... or your OpenAI key",
          label: "OpenAI API Key",
          badge: "OPENAI",
          help: "OpenAI GPT-4o series models provide robust multilingual German instruction.",
        };
    }
  };

  const currentInfo = getProviderInfo(provider);

  return (
    <div className="glass-panel-elevated" style={{ padding: "2.5rem", maxWidth: "780px", margin: "0 auto" }}>
      
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <div>
          <span style={{ fontSize: "0.75rem", textTransform: "uppercase", color: "var(--accent-primary)", letterSpacing: "1px", fontWeight: "700" }}>
            Configuration & Pipeline Controls
          </span>
          <h2 style={{ fontSize: "1.5rem", fontWeight: "700", color: "#ffffff" }}>
            Engine Settings & AI LLM Providers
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
          ✓ {savedBanner}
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
              {isLlmActive ? `Live AI Pipeline Configured (${provider})` : "Default Mode (Static Fallback Templates)"}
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
            {isLlmActive ? currentInfo.badge : "DEFAULT TEMPLATES"}
          </span>
        </div>

        <p style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "1.2rem", lineHeight: "1.4" }}>
          {currentInfo.help} LangFlow dynamically orchestrates CEFR German dialogue scenarios, real-time oral grammar diagnostics, and native conversational recasts.
        </p>

        <div style={{ display: "grid", gap: "1.25rem" }}>
          
          {/* Provider Selection */}
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.35rem", fontWeight: "600" }}>
              LLM Provider Engine
            </label>
            <select
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value as LLMProviderType)}
              style={{
                width: "100%",
                background: "rgba(0,0,0,0.5)",
                border: "1px solid var(--border-color)",
                color: "#ffffff",
                padding: "0.65rem 0.85rem",
                borderRadius: "8px",
                fontSize: "0.9rem",
                cursor: "pointer"
              }}
            >
              <option value="mistral">Mistral AI (Recommended: mistral-small-latest, mistral-large-latest)</option>
              <option value="groq">Groq (Ultra Low Latency: llama-3.3-70b, llama-3.1-8b)</option>
              <option value="gemini">Google Gemini (gemini-2.5-flash, gemini-2.5-flash-lite)</option>
              <option value="deepseek">DeepSeek AI (deepseek-chat, deepseek-reasoner)</option>
              <option value="openai">OpenAI (GPT-4o, GPT-4o Mini)</option>
            </select>
          </div>

          {/* Dynamic Model Selection ComboBox */}
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.35rem", fontWeight: "600" }}>
              Active Model (Live Auto-Discovery & Curated Catalog)
            </label>
            <ModelComboBox
              provider={provider}
              apiKey={apiKey}
              selectedModel={model}
              onSelectModel={(newModel) => setModel(newModel)}
            />
          </div>

          {/* API Key Input and Action Buttons */}
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "0.35rem", fontWeight: "600" }}>
              {currentInfo.label}
            </label>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <input
                type="password"
                placeholder={currentInfo.keyPlaceholder}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                style={{
                  flex: "1 1 240px",
                  background: "rgba(0,0,0,0.5)",
                  border: "1px solid var(--border-color)",
                  color: "#ffffff",
                  padding: "0.65rem 0.85rem",
                  borderRadius: "8px",
                  fontSize: "0.9rem"
                }}
              />
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testStatus.testing || !apiKey.trim()}
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid var(--border-color)",
                  color: "#ffffff",
                  padding: "0.65rem 1rem",
                  borderRadius: "8px",
                  fontWeight: "600",
                  fontSize: "0.85rem",
                  cursor: apiKey.trim() ? "pointer" : "not-allowed",
                  opacity: apiKey.trim() ? 1 : 0.5
                }}
              >
                {testStatus.testing ? "Testing..." : "⚡ Test Connection"}
              </button>
              <button
                type="button"
                onClick={handleSaveLlm}
                style={{
                  background: "var(--accent-primary)",
                  border: "none",
                  color: "#ffffff",
                  padding: "0.65rem 1.25rem",
                  borderRadius: "8px",
                  fontWeight: "700",
                  fontSize: "0.85rem",
                  cursor: "pointer"
                }}
              >
                Save & Activate
              </button>
            </div>
          </div>

          {/* Test Status Banner */}
          {testStatus.result && (
            <div style={{
              background: testStatus.result.ok ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)",
              border: testStatus.result.ok ? "1px solid var(--accent-emerald)" : "1px solid var(--accent-rose)",
              padding: "0.75rem 1rem",
              borderRadius: "8px",
              fontSize: "0.85rem",
              color: testStatus.result.ok ? "#6ee7b7" : "#fca5a5"
            }}>
              {testStatus.result.ok
                ? `✓ ${testStatus.result.message} (${testStatus.result.latencyMs}ms)`
                : `✗ Connection Error: ${testStatus.result.message}`}
            </div>
          )}
        </div>
      </div>

      {/* Pedagogical & Audio Controls */}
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
