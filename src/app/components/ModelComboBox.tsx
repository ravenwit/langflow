"use client";

import React, { useState, useEffect, useRef } from "react";
import type { LLMProviderType, ModelDescriptor } from "@/lib/scenario/llmClient";
import { CURATED_MODELS } from "@/lib/scenario/llmClient";

interface ModelComboBoxProps {
  provider: LLMProviderType;
  apiKey: string;
  selectedModel: string;
  onSelectModel: (model: string) => void;
}

export const ModelComboBox: React.FC<ModelComboBoxProps> = ({
  provider,
  apiKey,
  selectedModel,
  onSelectModel,
}) => {
  const [models, setModels] = useState<ModelDescriptor[]>(CURATED_MODELS[provider] || []);
  const [loading, setLoading] = useState<boolean>(false);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [source, setSource] = useState<"live" | "curated">("curated");
  const [error, setError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  const fetchModels = async (prov: LLMProviderType, key: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/llm/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: prov, apiKey: key.trim() }),
      });
      const data = await res.json();
      if (data.ok && Array.isArray(data.models) && data.models.length > 0) {
        setModels(data.models);
        setSource(data.source || "curated");
        if (data.error) setError(data.error);
      } else {
        setModels(CURATED_MODELS[prov] || []);
        setSource("curated");
        if (data.error) setError(data.error);
      }
    } catch (err: any) {
      setModels(CURATED_MODELS[prov] || []);
      setSource("curated");
      setError(err?.message || "Failed to fetch live models");
    } finally {
      setLoading(false);
    }
  };

  // Re-fetch models when provider or apiKey changes (debounced for apiKey typing)
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchModels(provider, apiKey);
    }, apiKey ? 400 : 0);
    return () => clearTimeout(timer);
  }, [provider, apiKey]);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredModels = models.filter(
    (m) =>
      m.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.description && m.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const isCustomInput = searchTerm.trim().length > 0 && !models.some((m) => m.id.toLowerCase() === searchTerm.toLowerCase());

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%" }}>
      
      {/* Top Bar: Live Status & Refresh Button */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.4rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
          <span style={{
            fontSize: "0.7rem",
            padding: "0.15rem 0.5rem",
            borderRadius: "4px",
            background: source === "live" ? "rgba(16, 185, 129, 0.2)" : "rgba(255, 255, 255, 0.08)",
            color: source === "live" ? "var(--accent-emerald)" : "var(--text-muted)",
            border: `1px solid ${source === "live" ? "rgba(16, 185, 129, 0.4)" : "rgba(255, 255, 255, 0.1)"}`,
            fontWeight: "700"
          }}>
            {source === "live" ? "● Live API Model Discovery" : "📦 Curated Model Catalog"}
          </span>
          {error && (
            <span style={{ fontSize: "0.7rem", color: "var(--accent-amber)" }} title={error}>
              ⚠️ {error.slice(0, 45)}...
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => fetchModels(provider, apiKey)}
          disabled={loading}
          style={{
            background: "transparent",
            border: "none",
            color: "var(--accent-primary)",
            fontSize: "0.75rem",
            fontWeight: "600",
            cursor: loading ? "wait" : "pointer",
            display: "flex",
            alignItems: "center",
            gap: "0.25rem",
            padding: "0.1rem 0.3rem",
          }}
        >
          <span style={{ display: "inline-block", transform: loading ? "rotate(360deg)" : "none", transition: "transform 0.5s ease" }}>
            🔄
          </span>
          {loading ? "Discovering..." : "Refresh Models"}
        </button>
      </div>

      {/* Main Input Box (Combo Trigger) */}
      <div style={{ position: "relative" }}>
        <input
          type="text"
          value={isOpen ? searchTerm : selectedModel}
          onFocus={() => {
            setSearchTerm("");
            setIsOpen(true);
          }}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            onSelectModel(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          placeholder="Select model or type custom model ID..."
          style={{
            width: "100%",
            background: "rgba(0,0,0,0.55)",
            border: isOpen ? "1px solid var(--accent-primary)" : "1px solid var(--border-color)",
            color: "#ffffff",
            padding: "0.65rem 2.5rem 0.65rem 0.85rem",
            borderRadius: "8px",
            fontSize: "0.9rem",
            outline: "none",
            boxShadow: isOpen ? "0 0 10px rgba(99, 102, 241, 0.25)" : "none",
          }}
        />

        {/* Dropdown Toggle Chevron */}
        <button
          type="button"
          onClick={() => {
            if (!isOpen) setSearchTerm("");
            setIsOpen(!isOpen);
          }}
          style={{
            position: "absolute",
            right: "0.5rem",
            top: "50%",
            transform: "translateY(-50%)",
            background: "transparent",
            border: "none",
            color: "var(--text-muted)",
            cursor: "pointer",
            fontSize: "0.85rem",
            padding: "0.3rem",
          }}
        >
          {isOpen ? "▲" : "▼"}
        </button>
      </div>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: 0,
            right: 0,
            zIndex: 100,
            background: "rgba(15, 23, 42, 0.96)",
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
            border: "1px solid var(--border-color)",
            borderRadius: "10px",
            maxHeight: "260px",
            overflowY: "auto",
            boxShadow: "0 10px 30px rgba(0, 0, 0, 0.6)",
          }}
        >
          {/* Custom Typed Value Prompt if not matching */}
          {isCustomInput && (
            <div
              onClick={() => {
                onSelectModel(searchTerm.trim());
                setIsOpen(false);
              }}
              style={{
                padding: "0.6rem 0.85rem",
                borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
                background: "rgba(99, 102, 241, 0.15)",
                color: "var(--accent-cyan)",
                fontSize: "0.85rem",
                cursor: "pointer",
                fontWeight: "600",
              }}
            >
              ➕ Use custom model: <strong>"{searchTerm.trim()}"</strong>
            </div>
          )}

          {filteredModels.length === 0 && !isCustomInput ? (
            <div style={{ padding: "1rem", textAlign: "center", color: "var(--text-muted)", fontSize: "0.85rem" }}>
              No models match "{searchTerm}"
            </div>
          ) : (
            filteredModels.map((m) => {
              const isSelected = selectedModel === m.id;
              return (
                <div
                  key={m.id}
                  onClick={() => {
                    onSelectModel(m.id);
                    setIsOpen(false);
                  }}
                  style={{
                    padding: "0.6rem 0.85rem",
                    cursor: "pointer",
                    background: isSelected ? "rgba(99, 102, 241, 0.25)" : "transparent",
                    borderBottom: "1px solid rgba(255, 255, 255, 0.04)",
                    transition: "background 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) e.currentTarget.style.background = "rgba(255, 255, 255, 0.06)";
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) e.currentTarget.style.background = "transparent";
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontWeight: isSelected ? "700" : "600", color: isSelected ? "#ffffff" : "#e2e8f0", fontSize: "0.88rem" }}>
                      {m.name || m.id}
                    </span>
                    <div style={{ display: "flex", gap: "0.3rem", alignItems: "center" }}>
                      {m.recommended && (
                        <span style={{
                          fontSize: "0.65rem",
                          background: "rgba(16, 185, 129, 0.2)",
                          color: "var(--accent-emerald)",
                          border: "1px solid rgba(16, 185, 129, 0.3)",
                          padding: "0.1rem 0.4rem",
                          borderRadius: "4px",
                          fontWeight: "700"
                        }}>
                          ✨ Recommended
                        </span>
                      )}
                      {isSelected && <span style={{ color: "var(--accent-primary)", fontSize: "0.85rem" }}>✓</span>}
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.15rem" }}>
                    <code style={{ fontSize: "0.75rem", color: "var(--accent-cyan)", background: "rgba(0,0,0,0.3)", padding: "0.05rem 0.3rem", borderRadius: "3px" }}>
                      {m.id}
                    </code>
                    {m.description && (
                      <span style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginLeft: "0.5rem" }}>
                        {m.description}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Quick Select Preset Buttons */}
      <div style={{ display: "flex", gap: "0.4rem", marginTop: "0.5rem", flexWrap: "wrap" }}>
        {(CURATED_MODELS[provider] || []).slice(0, 3).map((preset) => {
          const isPresetSelected = selectedModel === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectModel(preset.id)}
              style={{
                background: isPresetSelected ? "var(--accent-primary)" : "rgba(255, 255, 255, 0.05)",
                border: "1px solid var(--border-color)",
                color: "#ffffff",
                padding: "0.25rem 0.55rem",
                borderRadius: "6px",
                fontSize: "0.72rem",
                fontWeight: isPresetSelected ? "700" : "500",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              {preset.recommended ? "✨ " : ""}{preset.name.split(" ")[0]} ({preset.id})
            </button>
          );
        })}
      </div>

    </div>
  );
};
