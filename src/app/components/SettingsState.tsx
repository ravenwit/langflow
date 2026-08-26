"use client";

import React, { useState } from "react";
import type { ScaffoldingConfig } from "@/lib/scenario/types";
import type { LLMConfig, LLMProviderType } from "@/lib/scenario/llmClient";
import { getDefaultModelForProvider, detectProviderFromKey } from "@/lib/scenario/llmClient";
import { ModelComboBox } from "./ModelComboBox";
import { useAuth } from "@/lib/auth/AuthContext";
import { AuthModal } from "./AuthModal";
import { loadUserLlmVault, saveUserLlmVault, type MultiProviderVault, DEFAULT_LLM_VAULT } from "@/lib/storage/userStorage";

export const DEFAULT_DACH_TOPIC_FALLBACKS = [
  "City Navigation & Public Transit",
  "Café & Bakery Culture",
  "University & Work Introductions",
  "Travel & Hiking in DACH",
  "Casual Socializing & Weekend Plans",
];

interface SettingsStateProps {
  scaffolding?: ScaffoldingConfig;
  ttsSpeed?: number;
  llmConfig?: LLMConfig;
  interestAnchors?: string[];
  onUpdateScaffolding?: (newScaffolding: Partial<ScaffoldingConfig>) => void;
  onUpdateTtsSpeed?: (speed: number) => void;
  onUpdateLlmConfig?: (newConfig: LLMConfig) => void;
  onUpdateInterestAnchors?: (anchors: string[]) => void;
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
  interestAnchors = ["computational physics", "academic collaboration"],
  onUpdateScaffolding,
  onUpdateTtsSpeed,
  onUpdateLlmConfig,
  onUpdateInterestAnchors,
  onBack,
}) => {
  const { user, isGuest, signOut } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  
  const [vault, setVault] = useState<MultiProviderVault>(() => loadUserLlmVault(user.id));
  const [provider, setProvider] = useState<LLMProviderType>(
    llmConfig.provider || vault.activeProvider || "mistral"
  );
  const [apiKey, setApiKey] = useState<string>(
    vault.keys[provider] || llmConfig.apiKey || ""
  );
  const [model, setModel] = useState<string>(
    vault.models[provider] || llmConfig.model || getDefaultModelForProvider(provider)
  );
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [testStatus, setTestStatus] = useState<{ testing: boolean; result?: { ok: boolean; message: string; latencyMs?: number } }>({ testing: false });

  // Sync state if llmConfig or interestAnchors prop changes
  React.useEffect(() => {
    const loadedVault = loadUserLlmVault(user.id);
    setVault(loadedVault);
    if (llmConfig.provider) {
      setProvider(llmConfig.provider);
      setApiKey(loadedVault.keys[llmConfig.provider] || llmConfig.apiKey || "");
      setModel(loadedVault.models[llmConfig.provider] || llmConfig.model || getDefaultModelForProvider(llmConfig.provider));
    }
  }, [user.id, llmConfig.provider, llmConfig.apiKey, llmConfig.model]);

  React.useEffect(() => {
    if (interestAnchors && interestAnchors.length > 0) {
      setAnchors(interestAnchors);
    }
  }, [interestAnchors]);

  const [anchors, setAnchors] = useState<string[]>(interestAnchors);
  const [newAnchorInput, setNewAnchorInput] = useState("");

  const suggestedAnchors = [
    "Computational Physics",
    "Machine Learning & AI",
    "German Philosophy",
    "Austrian Alpine Hiking",
    "Berlin Startup Ecosystem",
  ];

  const handleAddAnchor = (topic: string) => {
    const trimmed = topic.trim();
    if (!trimmed || anchors.includes(trimmed)) return;
    const updated = [...anchors, trimmed];
    setAnchors(updated);
    if (onUpdateInterestAnchors) {
      onUpdateInterestAnchors(updated);
    }
  };

  const handleRemoveAnchor = (index: number) => {
    const updated = anchors.filter((_, i) => i !== index);
    setAnchors(updated);
    if (onUpdateInterestAnchors) {
      onUpdateInterestAnchors(updated);
    }
  };

  const handleProviderChange = (newProvider: LLMProviderType) => {
    const updatedVault: MultiProviderVault = {
      ...vault,
      activeProvider: newProvider,
    };
    setVault(updatedVault);
    setProvider(newProvider);
    const existingKey = updatedVault.keys[newProvider] || "";
    const existingModel = updatedVault.models[newProvider] || getDefaultModelForProvider(newProvider);
    setApiKey(existingKey);
    setModel(existingModel);
    setTestStatus({ testing: false });
    saveUserLlmVault(user.id, updatedVault);

    if (onUpdateLlmConfig) {
      onUpdateLlmConfig({
        provider: newProvider,
        apiKey: existingKey,
        model: existingModel,
      });
    }
  };

  const handleApiKeyChange = (val: string) => {
    setApiKey(val);
    const detected = detectProviderFromKey(val);
    const activeProv = detected || provider;
    
    if (detected && detected !== provider) {
      setProvider(detected);
    }

    const updatedVault: MultiProviderVault = {
      ...vault,
      activeProvider: activeProv,
      keys: {
        ...vault.keys,
        [activeProv]: val.trim(),
      },
    };
    setVault(updatedVault);
    saveUserLlmVault(user.id, updatedVault);

    if (onUpdateLlmConfig) {
      onUpdateLlmConfig({
        provider: activeProv,
        apiKey: val.trim(),
        model: updatedVault.models[activeProv] || getDefaultModelForProvider(activeProv),
      });
    }
  };

  const handleModelChange = (newModel: string) => {
    setModel(newModel);
    const updatedVault: MultiProviderVault = {
      ...vault,
      models: {
        ...vault.models,
        [provider]: newModel,
      },
    };
    setVault(updatedVault);
    saveUserLlmVault(user.id, updatedVault);

    if (onUpdateLlmConfig) {
      onUpdateLlmConfig({
        provider,
        apiKey: apiKey.trim(),
        model: newModel,
      });
    }
  };

  const handleSaveLlm = () => {
    const trimmedKey = apiKey.trim();
    const trimmedModel = model.trim() || getDefaultModelForProvider(provider);
    const updatedVault: MultiProviderVault = {
      ...vault,
      activeProvider: provider,
      keys: {
        ...vault.keys,
        [provider]: trimmedKey,
      },
      models: {
        ...vault.models,
        [provider]: trimmedModel,
      },
    };
    setVault(updatedVault);
    saveUserLlmVault(user.id, updatedVault);

    if (onUpdateLlmConfig) {
      onUpdateLlmConfig({ provider, apiKey: trimmedKey, model: trimmedModel });
    }
    setSavedBanner(`LLM configuration saved (${provider.toUpperCase()} / ${trimmedModel}). Live AI scenario pipeline active!`);
    setTimeout(() => setSavedBanner(null), 4000);
  };

  const handleTestConnection = async () => {
    const trimmedKey = apiKey.trim();
    const trimmedModel = model.trim() || getDefaultModelForProvider(provider);
    if (!trimmedKey) {
      setTestStatus({ testing: false, result: { ok: false, message: "Please enter an API key first." } });
      return;
    }
    setTestStatus({ testing: true });
    try {
      const res = await fetch("/api/health/llm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          llm_config: { provider, apiKey: trimmedKey, model: trimmedModel },
        }),
      });
      const data = await res.json();
      setTestStatus({ testing: false, result: data });

      // If test passes, automatically persist key to vault
      if (data.ok) {
        const updatedVault: MultiProviderVault = {
          ...vault,
          activeProvider: provider,
          keys: { ...vault.keys, [provider]: trimmedKey },
          models: { ...vault.models, [provider]: trimmedModel },
        };
        setVault(updatedVault);
        saveUserLlmVault(user.id, updatedVault);
        if (onUpdateLlmConfig) {
          onUpdateLlmConfig({ provider, apiKey: trimmedKey, model: trimmedModel });
        }
      }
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
          name: "Google Gemini (gemini-2.0-flash, gemini-1.5-flash)",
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
    <div style={{ maxWidth: "840px", margin: "0 auto", paddingBottom: "2rem" }}>
      
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
        <div>
          <span style={{ fontSize: "0.75rem", textTransform: "uppercase", color: "#818CF8", letterSpacing: "1px", fontWeight: "700" }}>
            Configuration & Pipeline Controls
          </span>
          <h2 style={{ fontSize: "1.5rem", fontWeight: "800", color: "#F9FAFB" }}>
            Engine Settings & AI Multi-Provider
          </h2>
        </div>
        <button
          onClick={onBack}
          style={{
            background: "rgba(255, 255, 255, 0.08)",
            border: "1px solid rgba(255, 255, 255, 0.15)",
            color: "#ffffff",
            padding: "0.45rem 0.9rem",
            borderRadius: "8px",
            fontSize: "0.85rem",
            fontWeight: "600",
            cursor: "pointer",
          }}
        >
          ⌂ Hub
        </button>
      </div>

      {savedBanner && (
        <div style={{
          background: "rgba(16, 185, 129, 0.2)",
          border: "1px solid #10B981",
          borderRadius: "8px",
          padding: "0.75rem 1rem",
          marginBottom: "1.5rem",
          color: "#6ee7b7",
          fontSize: "0.85rem",
          fontWeight: "600",
        }}>
          ✓ {savedBanner}
        </div>
      )}

      {/* ========================================================= */}
      {/* 0. SCHOLAR ACCOUNT & PERSISTENT CLOUD PROFILE            */}
      {/* ========================================================= */}
      <div
        style={{
          background: "linear-gradient(135deg, rgba(30, 41, 59, 0.8), rgba(15, 23, 42, 0.9))",
          backdropFilter: "blur(16px)",
          border: "1px solid rgba(99, 102, 241, 0.3)",
          borderRadius: "16px",
          padding: "1.5rem",
          marginBottom: "1.5rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "1rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <div
            style={{
              width: "46px",
              height: "46px",
              borderRadius: "12px",
              background: isGuest
                ? "linear-gradient(135deg, #6B7280 0%, #4B5563 100%)"
                : "linear-gradient(135deg, #4F46E5 0%, #3B82F6 100%)",
              color: "#FFFFFF",
              fontSize: "1.2rem",
              fontWeight: "800",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {isGuest ? "👤" : "🎓"}
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <h3 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#F9FAFB" }}>
                {user.displayName || user.email}
              </h3>
              <span
                style={{
                  background: isGuest ? "rgba(245, 158, 11, 0.2)" : "rgba(16, 185, 129, 0.2)",
                  border: `1px solid ${isGuest ? "#F59E0B" : "#10B981"}`,
                  color: isGuest ? "#FCD34D" : "#6EE7B7",
                  fontSize: "0.72rem",
                  fontWeight: "800",
                  padding: "0.15rem 0.5rem",
                  borderRadius: "6px",
                }}
              >
                {isGuest ? "GUEST MODE" : "AUTHENTICATED SCHOLAR"}
              </span>
            </div>
            <p style={{ fontSize: "0.8rem", color: "#9CA3AF", marginTop: "0.2rem" }}>
              User ID: <code style={{ color: "#818CF8", fontSize: "0.75rem" }}>{user.id}</code> · All data is isolated and persistent.
            </p>
          </div>
        </div>

        <div style={{ display: "flex", gap: "0.75rem" }}>
          {isGuest ? (
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              style={{
                background: "linear-gradient(135deg, #4F46E5, #3B82F6)",
                border: "none",
                borderRadius: "8px",
                color: "#FFFFFF",
                fontWeight: "700",
                fontSize: "0.85rem",
                padding: "0.55rem 1.1rem",
                cursor: "pointer",
              }}
            >
              Sign In / Create Account
            </button>
          ) : (
            <button
              type="button"
              onClick={() => signOut()}
              style={{
                background: "rgba(239, 68, 68, 0.15)",
                border: "1px solid rgba(239, 68, 68, 0.3)",
                borderRadius: "8px",
                color: "#FCA5A5",
                fontWeight: "700",
                fontSize: "0.85rem",
                padding: "0.55rem 1.1rem",
                cursor: "pointer",
              }}
            >
              Sign Out
            </button>
          )}
        </div>
      </div>

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />

      {/* ========================================================= */}
      {/* 1. PERSONAL INTEREST ANCHORS MANAGEMENT                   */}
      {/* ========================================================= */}
      <div
        style={{
          background: "rgba(17, 24, 39, 0.75)",
          backdropFilter: "blur(16px)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "16px",
          padding: "1.5rem",
          marginBottom: "1.5rem",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
          <div>
            <h3 style={{ fontSize: "1.1rem", fontWeight: "700", color: "#F9FAFB" }}>
              Personal Interest Anchors ($i+1$ Customization)
            </h3>
            <p style={{ fontSize: "0.8rem", color: "#9CA3AF" }}>
              Dynamic dialogue scenarios will contextualize vocabulary around these professional & personal domains.
            </p>
          </div>
          <span style={{ fontSize: "0.75rem", color: "#A5B4FC", background: "rgba(99, 102, 241, 0.15)", padding: "0.2rem 0.55rem", borderRadius: "6px", fontWeight: "700" }}>
            {anchors.length} ACTIVE
          </span>
        </div>

        {/* Current Active Anchors */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1rem" }}>
          {anchors.map((anchor, idx) => (
            <div
              key={idx}
              style={{
                background: "rgba(99, 102, 241, 0.2)",
                border: "1px solid rgba(99, 102, 241, 0.4)",
                color: "#E0E7FF",
                padding: "0.35rem 0.75rem",
                borderRadius: "20px",
                fontSize: "0.82rem",
                display: "flex",
                alignItems: "center",
                gap: "0.45rem",
              }}
            >
              <span>{anchor}</span>
              <button
                onClick={() => handleRemoveAnchor(idx)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#9CA3AF",
                  cursor: "pointer",
                  padding: "0",
                  fontSize: "0.75rem",
                }}
              >
                ✕
              </button>
            </div>
          ))}

          {anchors.length === 0 && (
            <div style={{ color: "#F59E0B", fontSize: "0.82rem", fontStyle: "italic" }}>
              ⚠️ No custom anchors configured. Defaulting to curated DACH immersion topics: {DEFAULT_DACH_TOPIC_FALLBACKS.slice(0, 3).join(", ")}...
            </div>
          )}
        </div>

        {/* 1-Click Suggestion Chips */}
        <div style={{ marginBottom: "1rem" }}>
          <div style={{ fontSize: "0.75rem", color: "#9CA3AF", marginBottom: "0.4rem" }}>
            1-Click Suggestions:
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
            {suggestedAnchors.map((suggested, idx) => (
              <button
                key={idx}
                onClick={() => handleAddAnchor(suggested)}
                disabled={anchors.includes(suggested)}
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                  color: anchors.includes(suggested) ? "#6B7280" : "#D1D5DB",
                  padding: "0.25rem 0.6rem",
                  borderRadius: "14px",
                  fontSize: "0.75rem",
                  cursor: anchors.includes(suggested) ? "default" : "pointer",
                }}
              >
                + {suggested}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Input */}
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <input
            type="text"
            value={newAnchorInput}
            onChange={(e) => setNewAnchorInput(e.target.value)}
            placeholder="Add custom topic (e.g. 'Renewable Energy Systems', 'Swiss Law')..."
            style={{
              flex: 1,
              background: "rgba(0,0,0,0.4)",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              color: "#ffffff",
              padding: "0.55rem 0.85rem",
              borderRadius: "8px",
              fontSize: "0.85rem",
            }}
          />
          <button
            onClick={() => {
              handleAddAnchor(newAnchorInput);
              setNewAnchorInput("");
            }}
            disabled={!newAnchorInput.trim()}
            style={{
              background: newAnchorInput.trim() ? "#6366F1" : "rgba(255, 255, 255, 0.08)",
              border: "none",
              color: "#ffffff",
              padding: "0.55rem 1rem",
              borderRadius: "8px",
              fontWeight: "600",
              fontSize: "0.82rem",
              cursor: newAnchorInput.trim() ? "pointer" : "not-allowed",
            }}
          >
            Add Topic
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. MULTI-PROVIDER LLM ENGINE INTEGRATION                  */}
      {/* ========================================================= */}
      <div
        style={{
          background: isLlmActive ? "rgba(99, 102, 241, 0.1)" : "rgba(245, 158, 11, 0.08)",
          border: isLlmActive ? "1px solid #6366F1" : "1px solid #F59E0B",
          borderRadius: "16px",
          padding: "1.5rem",
          marginBottom: "1.5rem",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span style={{ fontSize: "1.2rem" }}>{isLlmActive ? "⚡" : "⚠️"}</span>
            <span style={{ fontWeight: "700", color: "#ffffff", fontSize: "1rem" }}>
              {isLlmActive ? `Live AI Pipeline (${provider.toUpperCase()})` : "Default Mode (Curated CEFR Templates)"}
            </span>
          </div>
          <span
            style={{
              fontSize: "0.75rem",
              padding: "0.2rem 0.6rem",
              borderRadius: "6px",
              background: isLlmActive ? "rgba(99, 102, 241, 0.3)" : "rgba(245, 158, 11, 0.2)",
              color: isLlmActive ? "#A5B4FC" : "#F59E0B",
              fontWeight: "700",
            }}
          >
            {isLlmActive ? currentInfo.badge : "DEFAULT TEMPLATES"}
          </span>
        </div>

        <p style={{ fontSize: "0.85rem", color: "#9CA3AF", marginBottom: "1.2rem", lineHeight: "1.4" }}>
          {currentInfo.help}
        </p>

        <div style={{ display: "grid", gap: "1.25rem" }}>
          {/* Provider Selection with Key Status Indicators */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.45rem" }}>
              <label style={{ fontSize: "0.8rem", color: "#9CA3AF", fontWeight: "600" }}>
                LLM Provider Engine
              </label>
              <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                {(["mistral", "groq", "gemini", "deepseek", "openai"] as const).map((prov) => {
                  const hasKey = Boolean(vault.keys[prov]?.trim());
                  const isCur = prov === provider;
                  return (
                    <button
                      key={prov}
                      type="button"
                      onClick={() => handleProviderChange(prov)}
                      style={{
                        background: isCur
                          ? "rgba(99, 102, 241, 0.3)"
                          : hasKey
                          ? "rgba(16, 185, 129, 0.15)"
                          : "rgba(255, 255, 255, 0.04)",
                        border: isCur
                          ? "1px solid #6366F1"
                          : hasKey
                          ? "1px solid rgba(16, 185, 129, 0.4)"
                          : "1px solid rgba(255, 255, 255, 0.08)",
                        color: isCur ? "#A5B4FC" : hasKey ? "#6EE7B7" : "#9CA3AF",
                        padding: "0.15rem 0.45rem",
                        borderRadius: "6px",
                        fontSize: "0.7rem",
                        fontWeight: "700",
                        cursor: "pointer",
                      }}
                    >
                      {prov.toUpperCase()} {hasKey ? "✓" : ""}
                    </button>
                  );
                })}
              </div>
            </div>

            <select
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value as LLMProviderType)}
              style={{
                width: "100%",
                background: "rgba(0,0,0,0.5)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                color: "#ffffff",
                padding: "0.65rem 0.85rem",
                borderRadius: "8px",
                fontSize: "0.9rem",
                cursor: "pointer",
              }}
            >
              <option value="mistral">Mistral AI (Recommended: mistral-small-latest, mistral-large-latest)</option>
              <option value="groq">Groq (Ultra Low Latency: llama-3.3-70b, llama-3.1-8b)</option>
              <option value="gemini">Google Gemini (gemini-2.0-flash, gemini-1.5-flash)</option>
              <option value="deepseek">DeepSeek AI (deepseek-chat, deepseek-reasoner)</option>
              <option value="openai">OpenAI (GPT-4o, GPT-4o Mini)</option>
            </select>
          </div>

          {/* Dynamic Model Selection ComboBox */}
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "#9CA3AF", marginBottom: "0.35rem", fontWeight: "600" }}>
              Active Model (Dynamic Auto-Discovery & Curated Catalog)
            </label>
            <ModelComboBox
              provider={provider}
              apiKey={apiKey}
              selectedModel={model}
              onSelectModel={(newModel) => handleModelChange(newModel)}
            />
          </div>

          {/* API Key Input and Action Buttons */}
          <div>
            <label style={{ display: "block", fontSize: "0.8rem", color: "#9CA3AF", marginBottom: "0.35rem", fontWeight: "600" }}>
              {currentInfo.label}
            </label>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <input
                type="password"
                placeholder={currentInfo.keyPlaceholder}
                value={apiKey}
                onChange={(e) => handleApiKeyChange(e.target.value)}
                style={{
                  flex: "1 1 240px",
                  background: "rgba(0,0,0,0.5)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  color: "#ffffff",
                  padding: "0.65rem 0.85rem",
                  borderRadius: "8px",
                  fontSize: "0.9rem",
                }}
              />
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testStatus.testing || !apiKey.trim()}
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.15)",
                  color: "#ffffff",
                  padding: "0.65rem 1rem",
                  borderRadius: "8px",
                  fontWeight: "600",
                  fontSize: "0.85rem",
                  cursor: apiKey.trim() ? "pointer" : "not-allowed",
                  opacity: apiKey.trim() ? 1 : 0.5,
                }}
              >
                {testStatus.testing ? "Testing..." : "⚡ Test Connection"}
              </button>
              <button
                type="button"
                onClick={handleSaveLlm}
                style={{
                  background: "#6366F1",
                  border: "none",
                  color: "#ffffff",
                  padding: "0.65rem 1.25rem",
                  borderRadius: "8px",
                  fontWeight: "700",
                  fontSize: "0.85rem",
                  cursor: "pointer",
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
              border: testStatus.result.ok ? "1px solid #10B981" : "1px solid #EF4444",
              padding: "0.75rem 1rem",
              borderRadius: "8px",
              fontSize: "0.85rem",
              color: testStatus.result.ok ? "#6ee7b7" : "#fca5a5",
            }}>
              {testStatus.result.ok
                ? `✓ ${testStatus.result.message} (${testStatus.result.latencyMs}ms)`
                : `✗ Connection Error: ${testStatus.result.message}`}
            </div>
          )}
        </div>
      </div>

      {/* ========================================================= */}
      {/* 3. PEDAGOGICAL & AUDIO SCAFFOLDING CONTROLS              */}
      {/* ========================================================= */}
      <div style={{ display: "grid", gap: "1.25rem" }}>
        {/* TTS Speed Slider */}
        <div style={{ background: "rgba(0,0,0,0.3)", padding: "1.25rem", borderRadius: "12px", border: "1px solid rgba(255, 255, 255, 0.08)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
            <label style={{ fontWeight: "600", color: "#ffffff" }}>Native German Audio Playback Speed</label>
            <span style={{ color: "#6366F1", fontWeight: "700" }}>{ttsSpeed}x</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="1.2"
            step="0.05"
            value={ttsSpeed}
            onChange={(e) => onUpdateTtsSpeed && onUpdateTtsSpeed(parseFloat(e.target.value))}
            style={{ width: "100%", accentColor: "#6366F1" }}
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
          border: "1px solid rgba(255, 255, 255, 0.08)",
          cursor: "pointer",
        }}>
          <div>
            <div style={{ fontWeight: "600", color: "#ffffff" }}>Show L1 English Translations</div>
            <div style={{ fontSize: "0.8rem", color: "#9CA3AF" }}>Display English translations under German dialogue turns</div>
          </div>
          <input
            type="checkbox"
            checked={scaffolding.show_l1_translation}
            onChange={(e) => onUpdateScaffolding && onUpdateScaffolding({ show_l1_translation: e.target.checked })}
            style={{ width: "20px", height: "20px", accentColor: "#6366F1" }}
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
          border: "1px solid rgba(255, 255, 255, 0.08)",
          cursor: "pointer",
        }}>
          <div>
            <div style={{ fontWeight: "600", color: "#ffffff" }}>Show Grammatical Role Annotations</div>
            <div style={{ fontSize: "0.8rem", color: "#9CA3AF" }}>Display [SUBJ], [VERB], [AKK-OBJ] labels above words</div>
          </div>
          <input
            type="checkbox"
            checked={scaffolding.show_grammar_labels}
            onChange={(e) => onUpdateScaffolding && onUpdateScaffolding({ show_grammar_labels: e.target.checked })}
            style={{ width: "20px", height: "20px", accentColor: "#06B6D4" }}
          />
        </label>
      </div>

    </div>
  );
};
