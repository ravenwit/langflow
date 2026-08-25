"use client";

import React, { useState, useEffect } from "react";
import { AppUIState, UIEventType } from "@/lib/uiStateMachine/types";
import { transition } from "@/lib/uiStateMachine/machine";
import { apiClient } from "@/lib/apiClient";
import { setupAutoSyncOnOnline } from "@/lib/mastery/offlineCache";

import { VaktHeader } from "./components/VaktHeader";
import { OnboardingState } from "./components/OnboardingState";
import { SessionPreviewState } from "./components/SessionPreviewState";
import { DeliveryState } from "./components/DeliveryState";
import { ComprehensionGateState } from "./components/ComprehensionGateState";
import { AnalyticBreakdownState } from "./components/AnalyticBreakdownState";
import { KinestheticWordcardState } from "./components/KinestheticWordcardState";
import { KinestheticClassificationState } from "./components/KinestheticClassificationState";
import { OralPrepState } from "./components/OralPrepState";
import { OralActiveState } from "./components/OralActiveState";
import { SttInputState } from "./components/SttInputState";
import { FeedbackState } from "./components/FeedbackState";
import { RecoveryBreakState } from "./components/RecoveryBreakState";
import { SessionDebriefState } from "./components/SessionDebriefState";
import { SettingsState } from "./components/SettingsState";
import { ProfileReviewState } from "./components/ProfileReviewState";

import type { Scenario } from "@/lib/scenario/types";
import type { FeedbackPackage } from "@/lib/feedback/types";
import type { UserProfile } from "@/lib/mastery/types";
import type { LLMConfig } from "@/lib/scenario/llmClient";
import { normalizeGeminiModel, getDefaultModelForProvider } from "@/lib/scenario/llmClient";
import { ensureUuid, generateUuid } from "@/lib/utils/uuid";

export default function Home() {
  const [currentState, setCurrentState] = useState<AppUIState>("ONBOARDING");
  const [cognitiveLoadIndex, setCognitiveLoadIndex] = useState<number>(0.35);
  const [monthPhase, setMonthPhase] = useState<number>(1);
  const [oralComfort, setOralComfort] = useState<number>(0.4);
  const [apiWarning, setApiWarning] = useState<string | null>(null);
  const [fallbackUsed, setFallbackUsed] = useState<boolean>(true);
  const [ttsSpeed, setTtsSpeed] = useState<number>(0.85);
  const [isAnalyzingOral, setIsAnalyzingOral] = useState<boolean>(false);

  const [llmConfig, setLlmConfig] = useState<LLMConfig>({
    provider: "mistral",
    apiKey: "",
    model: "mistral-small-latest",
  });

  // Restore saved LLM configuration from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("langflow_llm_config");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          const provider = parsed.provider || "mistral";
          const model = provider === "gemini" ? normalizeGeminiModel(parsed.model) : (parsed.model || getDefaultModelForProvider(provider));
          setLlmConfig({ provider, apiKey: parsed.apiKey || "", model });
        }
      }
    } catch {}
  }, []);

  const [userProfile, setUserProfile] = useState<UserProfile>({
    user_id: ensureUuid("learner-01"),
    current_month_phase: 1,
    native_language: "en",
    code_switch_frequency: 0.2,
    total_sessions: 0,
    total_minutes: 0,
    session_log: [],
    created_at: new Date().toISOString(),
    interest_domains: [
      { domain_label: "computational physics", domain_weight: 0.85, sub_topics: ["phase space", "simulation"], vocabulary_anchors: ["Modell", "Simulation"] },
      { domain_label: "academic collaboration", domain_weight: 0.65, sub_topics: ["lab research", "publications"], vocabulary_anchors: ["Ergebnis", "prüfen"] },
    ],
    daily_contexts: [{ label: "academic collaboration" }],
    cognitive_profile: {
      average_processing_lag_ms: 2200,
      oral_production_comfort: 0.45,
      anxiety_signals_detected: 0,
      working_memory_load_tolerance: "MEDIUM",
      preferred_input_modality: "BALANCED",
      current_month_phase: 1,
    },
  });

  const [scaffolding, setScaffolding] = useState({
    show_l1_translation: true,
    show_grammar_labels: true,
    word_cards_presorted: false,
    oral_prep_time_seconds: 20,
    codeswitching_invite_shown: true,
  });

  // Sample active scenario & turn
  const [scenario, setScenario] = useState<Scenario>({
    scenario_id: "demo-scenario-01",
    generated_at: new Date().toISOString(),
    domain_tag: "computational_physics",
    context_tag: "academic_collaboration",
    difficulty_level: "A1",
    target_grammar_concepts: ["concept-akkusativ", "concept-perfekt"],
    target_vocabulary: ["optimieren", "Modell", "Ergebnis"],
    scenario_premise: "Du besprichst die Simulation einer Phasenraum-Animation in Python mit deinem Kollegen.",
    scenario_premise_l1: "You are discussing a phase space animation simulation in Python with your German colleague.",
    dialogue_turns: [
      {
        speaker: "AI_AGENT",
        text_de: "Ich habe die Simulation für das Modell gestartet.",
        text_l1: "I started the simulation for the model.",
        word_card_set: [
          { word_de: "Ich", grammatical_role: "SUBJ", correct_position: 0, lemma_de: "ich", meaning_l1: "I", part_of_speech: "Personal Pronoun", morphology: "1st Person Sg. Nom.", rule_explanation: "Subject pronoun in Nominative case." },
          { word_de: "habe", grammatical_role: "VERB", correct_position: 1, lemma_de: "haben", meaning_l1: "have", part_of_speech: "Auxiliary Verb", morphology: "1st Person Sg. Pres.", rule_explanation: "Auxiliary verb in Position 2 forming Perfekt tense." },
          { word_de: "die", grammatical_role: "ART", correct_position: 2, lemma_de: "der/die/das", meaning_l1: "the", part_of_speech: "Definite Article", morphology: "Fem. Sg. Accusative", rule_explanation: "Definite article agreeing with feminine noun 'Simulation'." },
          { word_de: "Simulation", grammatical_role: "AKK-OBJ", correct_position: 3, lemma_de: "Simulation", meaning_l1: "simulation", part_of_speech: "Noun (Feminine)", morphology: "Fem. Sg. Accusative", rule_explanation: "Direct object in Accusative case receiving the verb's action." },
          { word_de: "gestartet", grammatical_role: "VERB-PART", correct_position: 4, lemma_de: "starten", meaning_l1: "started", part_of_speech: "Past Participle", morphology: "Partizip II", rule_explanation: "Past participle closing the verbal sentence bracket (Satzklammer)." },
        ],
      },
      {
        speaker: "USER",
        text_de: "Ich habe das Ergebnis bereits geprüft.",
        text_l1: "I have already checked the result.",
        word_card_set: [
          { word_de: "Ich", grammatical_role: "SUBJ", correct_position: 0, lemma_de: "ich", meaning_l1: "I", part_of_speech: "Personal Pronoun", morphology: "1st Person Sg. Nom.", rule_explanation: "Subject pronoun in Nominative case." },
          { word_de: "habe", grammatical_role: "VERB", correct_position: 1, lemma_de: "haben", meaning_l1: "have", part_of_speech: "Auxiliary Verb", morphology: "1st Person Sg. Pres.", rule_explanation: "Auxiliary verb in Position 2." },
          { word_de: "das", grammatical_role: "ART", correct_position: 2, lemma_de: "der/die/das", meaning_l1: "the", part_of_speech: "Definite Article", morphology: "Neut. Sg. Accusative", rule_explanation: "Definite article for neuter singular noun 'Ergebnis'." },
          { word_de: "Ergebnis", grammatical_role: "AKK-OBJ", correct_position: 3, lemma_de: "Ergebnis", meaning_l1: "result / output", part_of_speech: "Noun (Neuter)", morphology: "Neut. Sg. Accusative", rule_explanation: "Direct object in Accusative case." },
          { word_de: "geprüft", grammatical_role: "VERB-PART", correct_position: 4, lemma_de: "prüfen", meaning_l1: "checked / verified", part_of_speech: "Past Participle", morphology: "Partizip II", rule_explanation: "Sentence-final past participle." },
        ],
      },
    ],
    review_concepts_embedded: [],
  });

  const [currentTurnIndex, setCurrentTurnIndex] = useState<number>(0);
  const activeTurn = scenario.dialogue_turns[currentTurnIndex] || scenario.dialogue_turns[0];

  const [feedback, setFeedback] = useState<FeedbackPackage>({
    primary_message: "Your meaning came through clearly.",
    grammar_correction: "Ah, du hast das Ergebnis geprüft — hervorragend!",
    rule_reminder: "In German Perfekt tense, the past participle (geprüft) goes to the end of the sentence.",
    pronunciation_note: "Watch the /g/ sound in 'geprüft'.",
    codeswitching_note: ["result ➔ Ergebnis"],
  });

  const advanceTurnOrState = () => {
    const nextIndex = currentTurnIndex + 1;
    if (nextIndex < scenario.dialogue_turns.length) {
      setCurrentTurnIndex(nextIndex);
      const nextTurn = scenario.dialogue_turns[nextIndex];
      if (nextTurn.speaker === "USER") {
        if (nextTurn.word_card_set && nextTurn.word_card_set.length > 0) {
          setCurrentState("KINESTHETIC_WORDCARD");
        } else {
          setCurrentState("ORAL_PREPARATION");
        }
      } else {
        setCurrentState("DELIVERY_AUDITORY_VISUAL");
      }
    } else {
      setCurrentState("SESSION_DEBRIEF");
    }
  };

  const dispatchEvent = (eventType: UIEventType, payload?: Record<string, unknown>) => {
    const result = transition(currentState, eventType);
    if (result.valid) {
      setCurrentState(result.to);
    } else {
      console.warn(`Invalid transition: ${result.error}`);
    }
  };

  const handleOnboardingComplete = async (data: any) => {
    const rawDomain = data?.rawInterests || data?.interestDomain || "computational_physics";
    const rawContext = data?.dailyContexts?.[0] || data?.dailyContext || "academic_collaboration";
    const resolvedUserId = ensureUuid(data?.userId || userProfile.user_id || "learner-01");
    const resolvedSessionId = generateUuid();

    setUserProfile((prev) => ({
      ...prev,
      user_id: resolvedUserId,
      interest_domains: [{ domain_label: rawDomain, domain_weight: 1.0, sub_topics: [], vocabulary_anchors: [] }],
      daily_contexts: [{ label: rawContext }],
    }));

    // 1. Save Profile (Halt and display warning if DB operation fails)
    const res = await apiClient.saveOnboardingProfile({
      user_id: resolvedUserId,
      raw_interests: data?.rawInterests ? [data.rawInterests] : [rawDomain],
      daily_contexts: data?.dailyContexts || [rawContext],
      calibration_latencies_ms: data?.calibrationLatencies || [2500, 3000, 2200],
      microphone_consent: data?.micConsent ?? true,
      native_language: "en",
    });

    if (!res.success) {
      setApiWarning(res.warning || "Failed to save onboarding profile to database.");
      return;
    }

    // 2. Dynamically Generate Scenario via LLM (or recover via CEFR fallback template)
    const scenarioRes = await apiClient.generateScenario({
      interest_domains: [{ domain_label: rawDomain, domain_weight: 1.0, sub_topics: [] }],
      daily_contexts: [{ label: rawContext }],
      review_queue: [],
      all_vocabulary: [],
      cognitive_load_index: 0.35,
      month_phase: 1,
      new_items_introduced_this_session: 0,
      llm_provider: llmConfig.provider,
      llm_api_key: llmConfig.apiKey,
      llm_model: llmConfig.model,
    });

    if (!scenarioRes.success) {
      setApiWarning(scenarioRes.warning || "Failed to generate dynamic scenario from LLM.");
      return;
    }

    if (scenarioRes.data?.scenario) {
      setScenario(scenarioRes.data.scenario);
      setFallbackUsed(Boolean(scenarioRes.data.fallback_used ?? (!llmConfig.apiKey)));
      setCurrentTurnIndex(0);
    }

    // 3. Initialize Orchestrator session
    const initRes = await apiClient.orchestratorInit({
      session_id: resolvedSessionId,
      user_id: resolvedUserId,
      estimated_duration_minutes: 15,
    });

    if (!initRes.success) {
      setApiWarning(initRes.warning || "Failed to initialize orchestrator session.");
      return;
    }

    dispatchEvent("ONBOARDING_COMPLETE");
  };

  const handleRegenerateScenario = async (configOverride?: LLMConfig) => {
    const activeConfig = configOverride || llmConfig;
    const rawDomain = userProfile.interest_domains?.[0]?.domain_label || "computational_physics";
    const rawContext = userProfile.daily_contexts?.[0]?.label || "academic_collaboration";

    const scenarioRes = await apiClient.generateScenario({
      interest_domains: [{ domain_label: rawDomain, domain_weight: 1.0, sub_topics: [] }],
      daily_contexts: [{ label: rawContext }],
      review_queue: [],
      all_vocabulary: [],
      cognitive_load_index: cognitiveLoadIndex,
      month_phase: monthPhase,
      new_items_introduced_this_session: 0,
      llm_provider: activeConfig.provider,
      llm_api_key: activeConfig.apiKey,
      llm_model: activeConfig.model,
    });

    if (!scenarioRes.success) {
      setApiWarning(scenarioRes.warning || "Failed to generate dynamic scenario from LLM.");
      return;
    }

    if (scenarioRes.data?.scenario) {
      setScenario(scenarioRes.data.scenario);
      setFallbackUsed(Boolean(scenarioRes.data.fallback_used ?? (!activeConfig.apiKey)));
      setCurrentTurnIndex(0);
    }
  };

  const handleUpdateLlmConfig = (newConfig: LLMConfig) => {
    setLlmConfig(newConfig);
    try {
      localStorage.setItem("langflow_llm_config", JSON.stringify(newConfig));
    } catch {}
    handleRegenerateScenario(newConfig);
  };

  // Auto-sync offline mastery queue upon network reconnection or session mount (Section 17)
  useEffect(() => {
    const unregister = setupAutoSyncOnOnline(userProfile.user_id, (report) => {
      if (report.synced_count > 0) {
        console.info(`Auto-synced ${report.synced_count} pending mastery mutations to Supabase.`);
      }
    });

    // Attempt draining offline queue on session init
    apiClient.syncOfflineMastery(userProfile.user_id).catch(() => {});

    return () => {
      unregister();
    };
  }, [userProfile.user_id]);

  // Oral Output Processing Handler — API oral processing & feedback builder with LLM support
  const handleOralSubmission = async (transcript: string, latencyMs: number = 2500) => {
    setIsAnalyzingOral(true);
    try {
      const oralRes = await apiClient.processOral({
        turn: activeTurn,
        scaffolding_config: scaffolding,
        month_phase: monthPhase,
        transcript,
        response_latency_ms: latencyMs,
        llm_config: llmConfig.apiKey ? llmConfig : undefined,
      });

      if (!oralRes.success && oralRes.warning) {
        setApiWarning(oralRes.warning);
      }

      // Write-through mastery updates for vocabulary & grammar concepts
      if (oralRes.data?.mastery_updates) {
        const vocabUpdates = oralRes.data.mastery_updates.vocabulary || [];
        const grammarUpdates = oralRes.data.mastery_updates.grammar || [];

        for (const v of vocabUpdates) {
          await apiClient.updateVocabularyMastery({
            user_id: userProfile.user_id,
            id: `vocab_${v.word_de.toLowerCase()}`,
            updates: {
              exposure_count: v.exposure_increment,
              correct_production_count: v.correct_production_increment,
              last_reviewed: new Date().toISOString(),
            },
          });
        }

        for (const g of grammarUpdates) {
          await apiClient.updateGrammarMastery({
            user_id: userProfile.user_id,
            concept_id: g.concept_id,
            updates: {
              last_reviewed: new Date().toISOString(),
            },
          });
        }
      }

      if (oralRes.data?.performance_record) {
        const fbRes = await apiClient.buildFeedback({
          action: "BUILD",
          performance: oralRes.data.performance_record as any,
          turn_text_de: activeTurn.text_de,
          llm_config: llmConfig.apiKey ? llmConfig : undefined,
        });

        if (!fbRes.success && fbRes.warning) {
          setApiWarning(fbRes.warning);
        } else if (fbRes.data?.feedback) {
          setFeedback(fbRes.data.feedback);
        }
      }
    } finally {
      setIsAnalyzingOral(false);
    }
  };

  const handleStartNextSession = async () => {
    const contexts = [
      "academic_collaboration",
      "lab_experiments",
      "conference_discussion",
      "code_review_sync",
      "office_hours",
      "project_milestone_review",
    ];
    const currentIndex = contexts.indexOf(userProfile.daily_contexts?.[0]?.label || "academic_collaboration");
    const nextContext = contexts[(currentIndex + 1) % contexts.length];

    setUserProfile((prev) => ({
      ...prev,
      daily_contexts: [{ label: nextContext }],
      total_sessions: prev.total_sessions + 1,
    }));

    const scenarioRes = await apiClient.generateScenario({
      interest_domains: userProfile.interest_domains,
      daily_contexts: [{ label: nextContext }],
      review_queue: [],
      all_vocabulary: [],
      cognitive_load_index: cognitiveLoadIndex,
      month_phase: monthPhase,
      new_items_introduced_this_session: 2,
      last_used_context: userProfile.daily_contexts?.[0]?.label,
      llm_provider: llmConfig.provider,
      llm_api_key: llmConfig.apiKey,
      llm_model: llmConfig.model,
    });

    if (scenarioRes.data?.scenario) {
      setScenario(scenarioRes.data.scenario);
      setFallbackUsed(Boolean(scenarioRes.data.fallback_used ?? (!llmConfig.apiKey)));
      setCurrentTurnIndex(0);
      setCurrentState("SESSION_PREVIEW");
    }
  };

  // Trigger Cognitive Load Escalation simulate with API call
  const handleSimulateLoadEscalation = async () => {
    setCognitiveLoadIndex(0.85);

    const loadRes = await apiClient.calculateCognitiveLoad({
      input: {
        recent_latencies_ms: [4500, 5000, 4800],
        average_processing_lag_ms: 2500,
        recent_errors_count: 3,
        replay_count_last_5_turns: 2,
        skipped_turns: 1,
        current_code_switch_rate: 0.4,
        phase_expected_switch_rate: 0.3,
      },
      current_scaffolding: scaffolding,
    });

    if (!loadRes.success && loadRes.warning) {
      setApiWarning(loadRes.warning);
    }

    dispatchEvent("LOAD_ESCALATION");
  };

  return (
    <main style={{ minHeight: "100vh", padding: "1.5rem", maxWidth: "1200px", margin: "0 auto" }}>
      
      {/* API Warning Banner */}
      {apiWarning && (
        <div style={{
          background: "rgba(239, 68, 68, 0.15)",
          border: "1px solid var(--accent-rose)",
          color: "#fca5a5",
          padding: "0.75rem 1rem",
          borderRadius: "8px",
          marginBottom: "1rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: "0.85rem"
        }}>
          <span>{apiWarning}</span>
          <button
            onClick={() => setApiWarning(null)}
            style={{ background: "transparent", border: "none", color: "#ffffff", cursor: "pointer" }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Analyzing Oral Input Overlay */}
      {isAnalyzingOral && (
        <div style={{
          background: "rgba(99, 102, 241, 0.2)",
          border: "1px solid var(--accent-primary)",
          borderRadius: "12px",
          padding: "1rem 1.5rem",
          marginBottom: "1.5rem",
          display: "flex",
          alignItems: "center",
          gap: "1rem",
          color: "#ffffff"
        }}>
          <div style={{ fontSize: "1.5rem", animation: "spin 1.5s linear infinite" }}>🔄</div>
          <div>
            <div style={{ fontWeight: "700", fontSize: "0.95rem" }}>AI Tutor Analyzing Speech...</div>
            <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
              Evaluating grammatical agreement, lexical match, and generating conversational recast.
            </div>
          </div>
        </div>
      )}

      {/* Top Header / Status Ribbon */}
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "1.75rem", fontWeight: "800", background: "linear-gradient(135deg, #ffffff, var(--text-muted))", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            LangFlow
          </h1>
          <p style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
            Pedagogical Engine • CEFR {scenario.difficulty_level} • Month Phase {monthPhase}/6
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
          
          {/* Fallback Mode Indicator */}
          <span style={{
            fontSize: "0.75rem",
            padding: "0.25rem 0.6rem",
            borderRadius: "6px",
            background: fallbackUsed ? "rgba(245, 158, 11, 0.2)" : "rgba(16, 185, 129, 0.2)",
            color: fallbackUsed ? "var(--accent-amber)" : "var(--accent-emerald)",
            border: `1px solid ${fallbackUsed ? "rgba(245, 158, 11, 0.4)" : "rgba(16, 185, 129, 0.4)"}`,
            fontWeight: "700"
          }}>
            {fallbackUsed ? "⚡ Mode: Default Template" : "✨ Mode: Live LLM Dynamic"}
          </span>

          {/* Current State Badge */}
          <span style={{
            fontSize: "0.75rem",
            padding: "0.25rem 0.6rem",
            borderRadius: "6px",
            background: "rgba(99, 102, 241, 0.2)",
            color: "var(--accent-primary)",
            border: "1px solid rgba(99, 102, 241, 0.4)",
            fontWeight: "700"
          }}>
            State: {currentState}
          </span>

          {/* Cognitive Load Indicator */}
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
            background: "rgba(0,0,0,0.3)",
            padding: "0.25rem 0.6rem",
            borderRadius: "6px",
            border: "1px solid var(--border-color)",
            fontSize: "0.75rem"
          }}>
            <span>🧠 Load:</span>
            <span style={{
              fontWeight: "700",
              color: cognitiveLoadIndex > 0.7 ? "var(--accent-rose)" : cognitiveLoadIndex > 0.4 ? "var(--accent-amber)" : "var(--accent-emerald)"
            }}>
              {(cognitiveLoadIndex * 100).toFixed(0)}%
            </span>
          </div>

          {/* Settings Button */}
          <button
            onClick={() => setCurrentState("SETTINGS")}
            style={{
              background: "rgba(255, 255, 255, 0.08)",
              border: "1px solid var(--border-color)",
              color: "#ffffff",
              padding: "0.35rem 0.75rem",
              borderRadius: "8px",
              fontSize: "0.8rem",
              cursor: "pointer"
            }}
          >
            ⚙️ AI Settings
          </button>
        </div>
      </header>

      {/* State Router */}
      {currentState === "ONBOARDING" && (
        <OnboardingState onComplete={handleOnboardingComplete} />
      )}

      {currentState === "SESSION_PREVIEW" && (
        <SessionPreviewState
          scenario={scenario}
          fallbackUsed={fallbackUsed}
          onConfirmReady={() => {
            dispatchEvent("USER_CONFIRMS_READY");
          }}
          onRegenerateScenario={() => handleRegenerateScenario()}
          onOpenSettings={() => setCurrentState("SETTINGS")}
        />
      )}

      {currentState === "PROFILE_REVIEW" && (
        <ProfileReviewState
          profile={userProfile}
          onBack={() => setCurrentState("SESSION_PREVIEW")}
        />
      )}

      {currentState === "DELIVERY_AUDITORY_VISUAL" && (
        <DeliveryState
          turn={activeTurn}
          scaffolding={scaffolding}
          playbackSpeed={ttsSpeed}
          onAudioComplete={() => {
            dispatchEvent("AUDIO_COMPLETE");
          }}
        />
      )}

      {currentState === "COMPREHENSION_GATE" && (
        <ComprehensionGateState
          sentenceDe={activeTurn.text_de}
          sentenceL1={activeTurn.text_l1}
          onYes={() => {
            advanceTurnOrState();
          }}
          onReplay={() => dispatchEvent("USER_SELECTS_REPLAY")}
          onExplain={() => dispatchEvent("USER_SELECTS_EXPLAIN")}
        />
      )}

      {currentState === "ANALYTIC_BREAKDOWN" && (
        <AnalyticBreakdownState
          turn={activeTurn}
          onComplete={() => {
            advanceTurnOrState();
          }}
        />
      )}

      {currentState === "KINESTHETIC_WORDCARD" && (
        <KinestheticWordcardState
          turn={activeTurn}
          presorted={scaffolding.word_cards_presorted}
          onTaskComplete={() => dispatchEvent("TASK_COMPLETE")}
          onTaskSkipped={() => dispatchEvent("TASK_SKIPPED")}
        />
      )}

      {currentState === "KINESTHETIC_CLASSIFICATION" && (
        <KinestheticClassificationState
          onComplete={() => dispatchEvent("TASK_COMPLETE")}
        />
      )}

      {currentState === "ORAL_PREPARATION" && (
        <OralPrepState
          turn={activeTurn}
          prepTimeSeconds={scaffolding.oral_prep_time_seconds}
          showCodeswitchInvite={scaffolding.codeswitching_invite_shown}
          onCountdownComplete={() => dispatchEvent("COUNTDOWN_COMPLETE")}
          onReadyEarly={() => dispatchEvent("USER_SELECTS_READY_EARLY")}
          onTypeInstead={() => dispatchEvent("USER_SELECTS_TYPE_INSTEAD")}
        />
      )}

      {currentState === "ORAL_ACTIVE" && (
        <OralActiveState
          targetText={activeTurn.text_de}
          onSpeechComplete={async (transcript, latency) => {
            await handleOralSubmission(transcript, latency);
            dispatchEvent("SPEECH_DETECTED_AND_ENDED");
          }}
          onTimeout={() => dispatchEvent("TIMEOUT_NO_SPEECH")}
          onAbandon={() => dispatchEvent("USER_ABANDONS")}
        />
      )}

      {currentState === "STT_INPUT" && (
        <SttInputState
          targetText={activeTurn.text_de}
          onSubmit={async (text) => {
            await handleOralSubmission(text);
            dispatchEvent("SUBMISSION_COMPLETE");
          }}
        />
      )}

      {currentState === "FEEDBACK_DISPLAY" && (
        <FeedbackState
          feedback={feedback}
          onDismiss={() => {
            advanceTurnOrState();
          }}
        />
      )}

      {currentState === "RECOVERY_BREAK" && (
        <RecoveryBreakState
          onBreakComplete={() => {
            setCognitiveLoadIndex(0.4);
            dispatchEvent("BREAK_COMPLETE");
          }}
          onEndSession={() => dispatchEvent("USER_ENDS_SESSION")}
        />
      )}

      {currentState === "SESSION_DEBRIEF" && (
        <SessionDebriefState
          summary={{
            totalTurns: scenario.dialogue_turns.length,
            meanLatencyMs: userProfile.cognitive_profile.average_processing_lag_ms || 2200,
            wordsReviewed: scenario.target_vocabulary.length,
            newItemsLearned: 2,
            grammarConceptsPracticed: scenario.target_grammar_concepts,
          }}
          onStartNextSession={handleStartNextSession}
          onExit={() => {
            apiClient.syncOfflineMastery(userProfile.user_id).catch(() => {});
            dispatchEvent("USER_EXITS");
          }}
        />
      )}

      {currentState === "SETTINGS" && (
        <SettingsState
          scaffolding={scaffolding}
          ttsSpeed={ttsSpeed}
          llmConfig={llmConfig}
          onUpdateScaffolding={(newScaff) => setScaffolding((prev) => ({ ...prev, ...newScaff }))}
          onUpdateTtsSpeed={(speed) => setTtsSpeed(speed)}
          onUpdateLlmConfig={(config) => handleUpdateLlmConfig(config)}
          onBack={() => setCurrentState("SESSION_PREVIEW")}
        />
      )}

      {currentState === "PROFILE_REVIEW" && (
        <ProfileReviewState
          profile={userProfile}
          onBack={() => setCurrentState("SESSION_PREVIEW")}
        />
      )}

    </main>
  );
}
