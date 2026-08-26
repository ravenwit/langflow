"use client";

import React, { useState } from "react";
import {
  PRECONFIGURED_SANDBOX_SCENARIOS,
  SandboxScenarioPreset,
  SandboxTurn,
  processSandboxTurnAsync,
} from "@/lib/sandbox/sandboxEngine";
import { apiClient } from "@/lib/apiClient";
import type { LLMConfig } from "@/lib/scenario/llmClient";

interface ConversationSandboxProps {
  llmConfig: LLMConfig;
  onBackToHub: () => void;
}

export function ConversationSandbox({ llmConfig, onBackToHub }: ConversationSandboxProps) {
  const [selectedPreset, setSelectedPreset] = useState<SandboxScenarioPreset>(
    PRECONFIGURED_SANDBOX_SCENARIOS[0]
  );
  const [turns, setTurns] = useState<SandboxTurn[]>([
    {
      id: "initial-ai-turn",
      speaker: "AI_AGENT",
      text_de: "Guten Tag! Willkommen bei uns in München. Nehmen Sie gerne Platz. Wie geht es Ihnen heute?",
      text_l1: "Hello! Welcome to our team in Munich. Please take a seat. How are you doing today?",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [inputText, setInputText] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [customPremise, setCustomPremise] = useState("");
  const [isCustomMode, setIsCustomMode] = useState(false);

  const handleSelectPreset = (preset: SandboxScenarioPreset) => {
    setSelectedPreset(preset);
    setIsCustomMode(false);
    // Initialize first greeting turn for the scenario
    let initialGreeting = "Hallo! Wie kann ich Ihnen heute helfen?";
    if (preset.id === "munich_tech_interview") {
      initialGreeting = "Guten Tag! Schön, dass Sie da sind. Erzählen Sie uns bitte kurz von Ihren bisherigen Projekten.";
    } else if (preset.id === "zurich_coffee_bar") {
      initialGreeting = "Grüezi mitenand! Was darf ich Ihnen heute Feines bringen?";
    } else if (preset.id === "berlin_apartment_viewing") {
      initialGreeting = "Guten Tag! Willkommen zur Wohnungsbesichtigung in Berlin-Mitte. Schauen Sie sich gerne in Ruhe um.";
    } else if (preset.id === "vienna_research_colleague") {
      initialGreeting = "Servus! Schön, dass du Zeit hast. Lass uns kurz die Simulationsergebnisse für die Konferenz besprechen.";
    }

    setTurns([
      {
        id: `greeting-${Date.now()}`,
        speaker: "AI_AGENT",
        text_de: initialGreeting,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
  };

  const handleSpeakTts = (text: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "de-DE";
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleStartSpeechRecognition = () => {
    if (typeof window === "undefined") return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Web Speech API is not supported in this browser. Please use keyboard input.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "de-DE";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      if (transcript) {
        setInputText(transcript);
        handleSubmit(transcript);
      }
    };

    recognition.start();
  };

  const handleSubmit = async (utteranceOverride?: string) => {
    const text = (utteranceOverride || inputText).trim();
    if (!text || isProcessing) return;

    const userTurn: SandboxTurn = {
      id: `user-${Date.now()}`,
      speaker: "USER",
      text_de: text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    const updatedTurns = [...turns, userTurn];
    setTurns(updatedTurns);
    setInputText("");
    setIsProcessing(true);

    try {
      const activePreset = isCustomMode
        ? {
            id: "custom_topic",
            title: "Custom Scenario",
            location: "DACH Region",
            rolePartner: "Gesprächspartner",
            userRole: "Learner",
            premise_de: customPremise || "Freies Gespräch auf Deutsch.",
            premise_en: customPremise || "Free conversation in German.",
            suggested_starters: ["Hallo!", "Ich freue mich auf das Gespräch."],
            cefr_level: "A2" as const,
            icon: "✨",
          }
        : selectedPreset;

      const res = await apiClient.processSandboxTurn({
        presetId: activePreset.id,
        customPreset: isCustomMode ? activePreset : undefined,
        utterance: text,
        history: updatedTurns,
        llmConfig: llmConfig.apiKey ? llmConfig : undefined,
      });

      let result = res.data?.data || res.data;
      if (!result || !result.response_de) {
        result = await processSandboxTurnAsync(activePreset, text, updatedTurns, llmConfig);
      }

      const aiTurn: SandboxTurn = {
        id: `ai-${Date.now()}`,
        speaker: "AI_AGENT",
        text_de: result.response_de,
        text_l1: result.response_l1,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        lexical_score: result.lexical_score,
        grammar_errors: result.detected_errors,
        recast_correction: result.recast_text,
      };

      setTurns((prev) => [...prev, aiTurn]);
      handleSpeakTts(result.response_de);
    } catch (err) {
      console.error("Sandbox turn failed:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div style={{ maxWidth: "1000px", margin: "0 auto", paddingBottom: "2rem" }}>
      
      {/* Top Header & Back Button */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
        <div>
          <h2 style={{ fontSize: "1.6rem", fontWeight: "800", color: "#F9FAFB", marginBottom: "0.2rem" }}>
            Conversation Sandbox
          </h2>
          <p style={{ color: "#9CA3AF", fontSize: "0.85rem" }}>
            Open-Ended Spoken Roleplay Simulator with Live ASR & German Recasting
          </p>
        </div>

        <button
          onClick={onBackToHub}
          style={{
            background: "rgba(255, 255, 255, 0.08)",
            border: "1px solid rgba(255, 255, 255, 0.15)",
            color: "#E5E7EB",
            padding: "0.5rem 1rem",
            borderRadius: "8px",
            fontSize: "0.85rem",
            fontWeight: "600",
            cursor: "pointer",
          }}
        >
          ⌂ Hub
        </button>
      </div>

      {/* Scenario Selector Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "0.75rem", marginBottom: "1.5rem" }}>
        {PRECONFIGURED_SANDBOX_SCENARIOS.map((preset) => {
          const isSelected = selectedPreset.id === preset.id && !isCustomMode;
          return (
            <button
              key={preset.id}
              onClick={() => handleSelectPreset(preset)}
              style={{
                background: isSelected
                  ? "linear-gradient(135deg, rgba(99, 102, 241, 0.25), rgba(16, 185, 129, 0.15))"
                  : "rgba(17, 24, 39, 0.7)",
                border: isSelected ? "1.5px solid #6366F1" : "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: "12px",
                padding: "0.85rem 1rem",
                textAlign: "left",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.3rem" }}>
                <span style={{ fontSize: "1.3rem" }}>{preset.icon}</span>
                <span
                  style={{
                    background: "rgba(255, 255, 255, 0.06)",
                    color: "#A5B4FC",
                    fontSize: "0.7rem",
                    fontWeight: "700",
                    padding: "0.15rem 0.45rem",
                    borderRadius: "4px",
                  }}
                >
                  {preset.cefr_level}
                </span>
              </div>
              <div style={{ fontWeight: "700", fontSize: "0.88rem", color: "#F9FAFB" }}>
                {preset.title}
              </div>
              <div style={{ fontSize: "0.72rem", color: "#9CA3AF", marginTop: "0.2rem" }}>
                {preset.location}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Dialogue Box */}
      <div
        style={{
          background: "rgba(17, 24, 39, 0.65)",
          backdropFilter: "blur(20px)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "16px",
          padding: "1.5rem",
          minHeight: "400px",
          maxHeight: "520px",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: "1.25rem",
          marginBottom: "1rem",
        }}
      >
        {/* Active Scenario Premise Pill */}
        <div
          style={{
            background: "rgba(99, 102, 241, 0.1)",
            border: "1px solid rgba(99, 102, 241, 0.25)",
            borderRadius: "10px",
            padding: "0.65rem 1rem",
            fontSize: "0.82rem",
            color: "#C7D2FE",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>🎯 <strong>Context:</strong> {selectedPreset.premise_de}</span>
          <span style={{ color: "#9CA3AF" }}>Partner: {selectedPreset.rolePartner}</span>
        </div>

        {/* Turn Messages */}
        {turns.map((turn) => {
          const isUser = turn.speaker === "USER";
          return (
            <div
              key={turn.id}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: isUser ? "flex-end" : "flex-start",
              }}
            >
              <div
                style={{
                  maxWidth: "80%",
                  background: isUser
                    ? "linear-gradient(135deg, #4F46E5, #6366F1)"
                    : "rgba(30, 41, 59, 0.85)",
                  border: isUser ? "none" : "1px solid rgba(255, 255, 255, 0.08)",
                  borderRadius: isUser ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                  padding: "1rem 1.25rem",
                  color: "#F9FAFB",
                  fontSize: "0.95rem",
                  lineHeight: "1.5",
                  boxShadow: "0 4px 15px rgba(0, 0, 0, 0.25)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.35rem", fontSize: "0.72rem", color: isUser ? "#C7D2FE" : "#818CF8", fontWeight: "700" }}>
                  <span>{isUser ? "You" : selectedPreset.rolePartner}</span>
                  <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                    {!isUser && (
                      <button
                        onClick={() => handleSpeakTts(turn.text_de)}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "#A5B4FC",
                          cursor: "pointer",
                          padding: "0",
                          fontSize: "0.75rem",
                        }}
                      >
                        🔊
                      </button>
                    )}
                    <span style={{ opacity: 0.7 }}>{turn.timestamp}</span>
                  </div>
                </div>

                <div>{turn.text_de}</div>

                {turn.text_l1 && (
                  <div style={{ fontSize: "0.8rem", color: "#9CA3AF", marginTop: "0.35rem" }}>
                    {turn.text_l1}
                  </div>
                )}

                {/* Recast Feedback Bubble */}
                {turn.recast_correction && (
                  <div
                    style={{
                      marginTop: "0.75rem",
                      paddingTop: "0.5rem",
                      borderTop: "1px solid rgba(255, 255, 255, 0.1)",
                      fontSize: "0.8rem",
                      color: "#6EE7B7",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.35rem",
                    }}
                  >
                    <span>💡</span>
                    <span>{turn.recast_correction}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isProcessing && (
          <div style={{ color: "#A5B4FC", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span style={{ animation: "spin 1s linear infinite" }}>🔄</span>
            <span>{selectedPreset.rolePartner} is thinking...</span>
          </div>
        )}
      </div>

      {/* Suggested Starter Chips */}
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}>
        {selectedPreset.suggested_starters.map((starter, idx) => (
          <button
            key={idx}
            onClick={() => {
              setInputText(starter);
              handleSubmit(starter);
            }}
            disabled={isProcessing}
            style={{
              background: "rgba(255, 255, 255, 0.04)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              color: "#D1D5DB",
              padding: "0.35rem 0.75rem",
              borderRadius: "16px",
              fontSize: "0.78rem",
              cursor: "pointer",
            }}
          >
            💬 "{starter}"
          </button>
        ))}
      </div>

      {/* Speech / Text Input Controls */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
        style={{ display: "flex", gap: "0.75rem" }}
      >
        <button
          type="button"
          onClick={handleStartSpeechRecognition}
          style={{
            background: isListening ? "#EF4444" : "rgba(99, 102, 241, 0.2)",
            border: `1px solid ${isListening ? "#EF4444" : "rgba(99, 102, 241, 0.4)"}`,
            color: "#ffffff",
            padding: "0 1.25rem",
            borderRadius: "12px",
            fontSize: "1.2rem",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: isListening ? "0 0 15px rgba(239, 68, 68, 0.6)" : "none",
          }}
          title={isListening ? "Listening..." : "Click to speak in German"}
        >
          {isListening ? "⏹️" : "🎙️"}
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={isListening ? "Listening to German speech..." : `Speak or type your German response to ${selectedPreset.rolePartner}...`}
          disabled={isProcessing}
          style={{
            flex: 1,
            background: "rgba(17, 24, 39, 0.8)",
            border: "1px solid rgba(255, 255, 255, 0.12)",
            borderRadius: "12px",
            padding: "0.85rem 1.1rem",
            color: "#ffffff",
            fontSize: "0.92rem",
            outline: "none",
          }}
        />

        <button
          type="submit"
          disabled={!inputText.trim() || isProcessing}
          style={{
            background: inputText.trim() && !isProcessing ? "linear-gradient(135deg, #4F46E5, #10B981)" : "rgba(255, 255, 255, 0.1)",
            border: "none",
            borderRadius: "12px",
            color: "#ffffff",
            fontWeight: "700",
            fontSize: "0.92rem",
            padding: "0 1.5rem",
            cursor: inputText.trim() && !isProcessing ? "pointer" : "not-allowed",
          }}
        >
          Send
        </button>
      </form>

    </div>
  );
}
