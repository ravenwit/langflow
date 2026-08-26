"use client";

import React, { useState } from "react";
import { askTutorAsync, TutorChatMessage, TutorExtractedVocab } from "@/lib/tutor/tutorClient";
import { apiClient } from "@/lib/apiClient";
import type { LLMConfig } from "@/lib/scenario/llmClient";

interface TutorChatProps {
  llmConfig: LLMConfig;
  onAddExtractedVocab?: (item: TutorExtractedVocab) => void;
  onBackToHub: () => void;
}

export function TutorChat({ llmConfig, onAddExtractedVocab, onBackToHub }: TutorChatProps) {
  const [messages, setMessages] = useState<TutorChatMessage[]>([
    {
      id: "welcome-msg",
      sender: "AI_TUTOR",
      text: "Hallo! I am your AI German Tutor & Morphosyntax Companion. Ask me anything about German grammar, word usage, case selection, or sentence structure!",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [inputQuery, setInputQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [addedVocabKeys, setAddedVocabKeys] = useState<Record<string, boolean>>({});

  const samplePrompts = [
    "What is the difference between kennen and wissen?",
    "Explain Wechselpräpositionen with examples",
    "How does Satzklammer work with modal verbs?",
    "When do I use Dativ vs. Akkusativ?",
  ];

  const handleSend = async (queryToSend?: string) => {
    const q = (queryToSend || inputQuery).trim();
    if (!q || isLoading) return;

    const userMsg: TutorChatMessage = {
      id: `user-${Date.now()}`,
      sender: "USER",
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    const updatedHistory = [...messages, userMsg];
    setMessages(updatedHistory);
    setInputQuery("");
    setIsLoading(true);

    try {
      const res = await apiClient.askTutor({
        query: q,
        history: updatedHistory,
        llmConfig: llmConfig.apiKey ? llmConfig : undefined,
      });

      let tutorData = res.data?.data || res.data;
      if (!tutorData || !tutorData.reply) {
        tutorData = await askTutorAsync(q, updatedHistory, llmConfig);
      }

      const aiMsg: TutorChatMessage = {
        id: `ai-${Date.now()}`,
        sender: "AI_TUTOR",
        text: tutorData.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        extracted_items: tutorData.extracted_vocabulary,
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const errorMsg: TutorChatMessage = {
        id: `error-${Date.now()}`,
        sender: "AI_TUTOR",
        text: "Entschuldigung, I encountered an issue processing your query. Please try again.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddVocab = (item: TutorExtractedVocab) => {
    if (onAddExtractedVocab) {
      onAddExtractedVocab(item);
    }
    setAddedVocabKeys((prev) => ({ ...prev, [item.lemma_de]: true }));
  };

  const getGenderColor = (gender?: string | null) => {
    switch (gender) {
      case "MASC":
        return "#3B82F6";
      case "FEM":
        return "#EF4444";
      case "NEUT":
        return "#10B981";
      default:
        return "#6366F1";
    }
  };

  return (
    <div style={{ maxWidth: "920px", margin: "0 auto", display: "flex", flexDirection: "column", height: "calc(100vh - 120px)", paddingBottom: "1rem" }}>
      
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
        <div>
          <h2 style={{ fontSize: "1.5rem", fontWeight: "800", color: "#F9FAFB", marginBottom: "0.15rem" }}>
            AI German Grammar & Lexicon Tutor
          </h2>
          <p style={{ color: "#9CA3AF", fontSize: "0.85rem" }}>
            Pedagogical Morphosyntax Companion with Auto-Entity Extraction
          </p>
        </div>

        <button
          onClick={onBackToHub}
          style={{
            background: "rgba(255, 255, 255, 0.08)",
            border: "1px solid rgba(255, 255, 255, 0.15)",
            color: "#E5E7EB",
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

      {/* Suggested Prompt Chips */}
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1rem" }}>
        {samplePrompts.map((prompt, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(prompt)}
            disabled={isLoading}
            style={{
              background: "rgba(99, 102, 241, 0.12)",
              border: "1px solid rgba(99, 102, 241, 0.3)",
              color: "#C7D2FE",
              borderRadius: "20px",
              padding: "0.35rem 0.75rem",
              fontSize: "0.78rem",
              fontWeight: "600",
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
          >
            💡 {prompt}
          </button>
        ))}
      </div>

      {/* Messages Scroll Area */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          background: "rgba(17, 24, 39, 0.6)",
          backdropFilter: "blur(16px)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "16px",
          padding: "1.25rem",
          display: "flex",
          flexDirection: "column",
          gap: "1.25rem",
        }}
      >
        {messages.map((msg) => {
          const isUser = msg.sender === "USER";
          return (
            <div
              key={msg.id}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: isUser ? "flex-end" : "flex-start",
              }}
            >
              <div
                style={{
                  maxWidth: "85%",
                  background: isUser
                    ? "linear-gradient(135deg, #4F46E5, #6366F1)"
                    : "rgba(30, 41, 59, 0.8)",
                  border: isUser ? "none" : "1px solid rgba(255, 255, 255, 0.08)",
                  borderRadius: isUser ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                  padding: "1rem 1.25rem",
                  color: "#F9FAFB",
                  fontSize: "0.92rem",
                  lineHeight: "1.6",
                  boxShadow: "0 4px 15px rgba(0, 0, 0, 0.2)",
                  whiteSpace: "pre-wrap",
                }}
              >
                {/* Speaker Tag */}
                <div
                  style={{
                    fontSize: "0.72rem",
                    fontWeight: "700",
                    color: isUser ? "#C7D2FE" : "#818CF8",
                    marginBottom: "0.35rem",
                    display: "flex",
                    justifyContent: "space-between",
                  }}
                >
                  <span>{isUser ? "You" : "AI German Tutor"}</span>
                  <span style={{ opacity: 0.7 }}>{msg.timestamp}</span>
                </div>

                <div>{msg.text}</div>

                {/* Extracted Vocabulary Items Pill Card */}
                {msg.extracted_items && msg.extracted_items.length > 0 && (
                  <div
                    style={{
                      marginTop: "1rem",
                      paddingTop: "0.75rem",
                      borderTop: "1px solid rgba(255, 255, 255, 0.1)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.6rem",
                    }}
                  >
                    <div style={{ fontSize: "0.75rem", color: "#34D399", fontWeight: "700", textTransform: "uppercase" }}>
                      ✨ Extracted Vocabulary
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                      {msg.extracted_items.map((item, idx) => {
                        const isAdded = addedVocabKeys[item.lemma_de];
                        return (
                          <div
                            key={idx}
                            style={{
                              background: "rgba(0, 0, 0, 0.4)",
                              border: `1px solid ${getGenderColor(item.gender)}50`,
                              borderRadius: "8px",
                              padding: "0.4rem 0.75rem",
                              display: "flex",
                              alignItems: "center",
                              gap: "0.6rem",
                              fontSize: "0.82rem",
                            }}
                          >
                            <span style={{ color: getGenderColor(item.gender), fontWeight: "700" }}>
                              {item.lemma_de}
                            </span>
                            <span style={{ color: "#9CA3AF" }}>— {item.meaning_l1}</span>

                            <button
                              onClick={() => handleAddVocab(item)}
                              disabled={isAdded}
                              style={{
                                background: isAdded ? "rgba(16, 185, 129, 0.2)" : "rgba(99, 102, 241, 0.2)",
                                border: `1px solid ${isAdded ? "#10B981" : "#6366F1"}`,
                                color: isAdded ? "#6EE7B7" : "#A5B4FC",
                                padding: "0.15rem 0.5rem",
                                borderRadius: "4px",
                                fontSize: "0.7rem",
                                fontWeight: "700",
                                cursor: isAdded ? "default" : "pointer",
                              }}
                            >
                              {isAdded ? "✓ Added" : "+ Flashcard"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", color: "#A5B4FC", fontSize: "0.85rem", padding: "0.5rem" }}>
            <span style={{ animation: "spin 1s linear infinite" }}>🔄</span>
            <span>AI Tutor is formulating morphological breakdown...</span>
          </div>
        )}
      </div>

      {/* Input Box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        style={{
          display: "flex",
          gap: "0.75rem",
          marginTop: "1rem",
        }}
      >
        <input
          type="text"
          value={inputQuery}
          onChange={(e) => setInputQuery(e.target.value)}
          placeholder="Ask about a German grammar rule, case, or word (e.g. 'Why is it dem Tisch?')..."
          disabled={isLoading}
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
          disabled={!inputQuery.trim() || isLoading}
          style={{
            background: inputQuery.trim() && !isLoading ? "linear-gradient(135deg, #4F46E5, #10B981)" : "rgba(255, 255, 255, 0.1)",
            border: "none",
            borderRadius: "12px",
            color: "#ffffff",
            fontWeight: "700",
            fontSize: "0.92rem",
            padding: "0 1.5rem",
            cursor: inputQuery.trim() && !isLoading ? "pointer" : "not-allowed",
            transition: "all 0.15s ease",
          }}
        >
          Send
        </button>
      </form>
    </div>
  );
}
