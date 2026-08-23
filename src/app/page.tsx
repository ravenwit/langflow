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

import { Scenario } from "@/lib/scenario/types";
import { FeedbackPackage } from "@/lib/feedback/types";
import { UserProfile } from "@/lib/mastery/types";
import { LLMConfig } from "@/lib/scenario/llmClient";

export default function Home() {
  const [currentState, setCurrentState] = useState<AppUIState>("ONBOARDING");
  const [cognitiveLoadIndex, setCognitiveLoadIndex] = useState<number>(0.35);
  const [monthPhase, setMonthPhase] = useState<number>(1);
  const [oralComfort, setOralComfort] = useState<number>(0.4);
  const [apiWarning, setApiWarning] = useState<string | null>(null);
  const [fallbackUsed, setFallbackUsed] = useState<boolean>(true);
  const [ttsSpeed, setTtsSpeed] = useState<number>(0.85);

  const [llmConfig, setLlmConfig] = useState<LLMConfig>({
    provider: "gemini",
    apiKey: "",
  });

  const [userProfile, setUserProfile] = useState<UserProfile>({
    user_id: "user-demo-01",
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
          { word_de: "Ich", grammatical_role: "SUBJ", correct_position: 0 },
          { word_de: "habe", grammatical_role: "VERB", correct_position: 1 },
          { word_de: "die", grammatical_role: "ART", correct_position: 2 },
          { word_de: "Simulation", grammatical_role: "AKK-OBJ", correct_position: 3 },
          { word_de: "gestartet", grammatical_role: "VERB-PART", correct_position: 4 },
        ],
      },
      {
        speaker: "USER",
        text_de: "Ich habe das Ergebnis bereits geprüft.",
        text_l1: "I have already checked the result.",
        word_card_set: [
          { word_de: "Ich", grammatical_role: "SUBJ", correct_position: 0 },
          { word_de: "habe", grammatical_role: "VERB", correct_position: 1 },
          { word_de: "das", grammatical_role: "ART", correct_position: 2 },
          { word_de: "Ergebnis", grammatical_role: "AKK-OBJ", correct_position: 3 },
          { word_de: "geprüft", grammatical_role: "VERB-PART", correct_position: 4 },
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

    setUserProfile((prev) => ({
      ...prev,
      interest_domains: [{ domain_label: rawDomain, domain_weight: 1.0, sub_topics: [], vocabulary_anchors: [] }],
      daily_contexts: [{ label: rawContext }],
    }));

    // 1. Save Profile (Halt and display warning if DB operation fails)
    const res = await apiClient.saveOnboardingProfile({
      user_id: data?.userId || "user-demo-01",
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
      session_id: `session-${Date.now()}`,
      user_id: data?.userId || "user-demo-01",
      estimated_duration_minutes: 15,
    });

    if (!initRes.success) {
      setApiWarning(initRes.warning || "Failed to initialize orchestrator session.");
      return;
    }

    dispatchEvent("ONBOARDING_COMPLETE");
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
        <div
          style={{
            background: "rgba(245, 158, 11, 0.15)",
            border: "1px solid #f59e0b",
            borderRadius: "8px",
            padding: "0.75rem 1rem",
            marginBottom: "1rem",
            color: "#fbbf24",
            fontSize: "0.85rem",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span>{apiWarning}</span>
          <button
            onClick={() => setApiWarning(null)}
            style={{
              background: "transparent",
              border: "none",
              color: "#fbbf24",
              fontWeight: "bold",
              cursor: "pointer",
              marginLeft: "1rem",
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* VAKT Telemetry Header */}
      <VaktHeader
        currentState={currentState}
        cognitiveLoadIndex={cognitiveLoadIndex}
        monthPhase={monthPhase}
        oralComfort={oralComfort}
        scaffolding={scaffolding}
        onStateSelect={(st) => setCurrentState(st)}
      />

      {/* Developer State Switcher Bar */}
      <div style={{
        background: "rgba(0,0,0,0.3)",
        border: "1px solid var(--border-color)",
        padding: "0.75rem 1rem",
        borderRadius: "12px",
        marginBottom: "1.5rem",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "0.5rem"
      }}>
        <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700" }}>
          State Machine Navigator (15 States):
        </span>
        {[
          "ONBOARDING",
          "SESSION_PREVIEW",
          "DELIVERY_AUDITORY_VISUAL",
          "COMPREHENSION_GATE",
          "ANALYTIC_BREAKDOWN",
          "KINESTHETIC_WORDCARD",
          "KINESTHETIC_CLASSIFICATION",
          "ORAL_PREPARATION",
          "ORAL_ACTIVE",
          "STT_INPUT",
          "FEEDBACK_DISPLAY",
          "RECOVERY_BREAK",
          "SESSION_DEBRIEF",
          "SETTINGS",
          "PROFILE_REVIEW",
        ].map((st) => (
          <button
            key={st}
            onClick={() => setCurrentState(st as AppUIState)}
            style={{
              padding: "0.25rem 0.6rem",
              borderRadius: "6px",
              border: currentState === st ? "1px solid var(--accent-primary)" : "1px solid rgba(255,255,255,0.1)",
              background: currentState === st ? "rgba(99, 102, 241, 0.3)" : "rgba(255,255,255,0.04)",
              color: currentState === st ? "#ffffff" : "var(--text-muted)",
              fontSize: "0.75rem",
              cursor: "pointer",
              fontWeight: currentState === st ? "700" : "400",
            }}
          >
            {st}
          </button>
        ))}

        <button
          onClick={handleSimulateLoadEscalation}
          style={{
            marginLeft: "auto",
            padding: "0.25rem 0.6rem",
            borderRadius: "6px",
            background: "rgba(244, 63, 94, 0.2)",
            border: "1px solid var(--accent-rose)",
            color: "#fecdd3",
            fontSize: "0.75rem",
            fontWeight: "700",
            cursor: "pointer"
          }}
        >
          ⚡ Simulate Critical Load (&gt;0.8)
        </button>
      </div>

      {/* Render Active UI State View Component */}
      {currentState === "ONBOARDING" && (
        <OnboardingState
          onComplete={(data) => {
            handleOnboardingComplete(data);
          }}
        />
      )}

      {currentState === "SESSION_PREVIEW" && (
        <SessionPreviewState
          scenario={scenario}
          fallbackUsed={fallbackUsed}
          onConfirmReady={() => dispatchEvent("USER_CONFIRMS_READY")}
        />
      )}

      {currentState === "DELIVERY_AUDITORY_VISUAL" && (
        <DeliveryState
          turn={activeTurn}
          scaffolding={scaffolding}
          playbackSpeed={ttsSpeed}
          onAudioComplete={() => dispatchEvent("AUDIO_COMPLETE")}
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
          onSpeechComplete={(transcript, latency) => {
            handleOralSubmission(transcript, latency);
            dispatchEvent("SPEECH_DETECTED_AND_ENDED");
          }}
          onTimeout={() => dispatchEvent("TIMEOUT_NO_SPEECH")}
          onAbandon={() => dispatchEvent("USER_ABANDONS")}
        />
      )}

      {currentState === "STT_INPUT" && (
        <SttInputState
          targetText={activeTurn.text_de}
          onSubmit={(text) => {
            handleOralSubmission(text);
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
          onUpdateLlmConfig={(config) => setLlmConfig(config)}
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
