"use client";

import React, { useState, useEffect } from "react";
import { AppUIState, UIEventType } from "@/lib/uiStateMachine/types";
import { transition } from "@/lib/uiStateMachine/machine";
import { apiClient } from "@/lib/apiClient";
import { setupAutoSyncOnOnline } from "@/lib/mastery/offlineCache";

import { AuthProvider, useAuth } from "@/lib/auth/AuthContext";
import { SidebarNav, NavTab } from "./components/SidebarNav";
import { LearningHub } from "./components/LearningHub";
import { FlashcardBank } from "./components/FlashcardBank";
import { TutorChat } from "./components/TutorChat";
import { ConversationSandbox } from "./components/ConversationSandbox";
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

import type { Scenario, ScaffoldingConfig } from "@/lib/scenario/types";
import type { FeedbackPackage } from "@/lib/feedback/types";
import type { UserProfile } from "@/lib/mastery/types";
import type { FlashcardItem, GrammarDimension } from "@/lib/flashcards/types";
import {
  DEFAULT_FLASHCARDS,
  DEFAULT_GRAMMAR_DIMENSIONS,
  calculateRetrievability,
  updateMasteryScore,
} from "@/lib/flashcards/scheduler";
import {
  DEFAULT_USER_PROFILE,
  DEFAULT_SCAFFOLDING,
  loadUserProfile,
  saveUserProfile,
  loadUserScaffolding,
  saveUserScaffolding,
  loadUserFlashcards,
  saveUserFlashcards,
  loadUserGrammar,
  saveUserGrammar,
  loadUserLlmConfig,
  saveUserLlmConfig,
} from "@/lib/storage/userStorage";
import type { TutorExtractedVocab } from "@/lib/tutor/tutorClient";
import type { LLMConfig } from "@/lib/scenario/llmClient";
import { normalizeGeminiModel, getDefaultModelForProvider } from "@/lib/scenario/llmClient";
import { ensureUuid, generateUuid } from "@/lib/utils/uuid";

function LangFlowApp() {
  const { user, isGuest } = useAuth();

  const [activeNavTab, setActiveNavTab] = useState<NavTab>("HUB");
  const [currentState, setCurrentState] = useState<AppUIState>("SESSION_PREVIEW");
  const [cognitiveLoadIndex, setCognitiveLoadIndex] = useState<number>(0.35);
  const [monthPhase, setMonthPhase] = useState<number>(1);
  const [oralComfort, setOralComfort] = useState<number>(0.45);
  const [apiWarning, setApiWarning] = useState<string | null>(null);
  const [fallbackUsed, setFallbackUsed] = useState<boolean>(true);
  const [ttsSpeed, setTtsSpeed] = useState<number>(0.85);
  const [isAnalyzingOral, setIsAnalyzingOral] = useState<boolean>(false);
  const [streakDays, setStreakDays] = useState<number>(7);

  // Dynamic User-Scoped State
  const [userProfile, setUserProfile] = useState<UserProfile>(() => DEFAULT_USER_PROFILE(user.id));
  const [scaffolding, setScaffolding] = useState<ScaffoldingConfig>(DEFAULT_SCAFFOLDING);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>(DEFAULT_FLASHCARDS);
  const [grammarDimensions, setGrammarDimensions] = useState<GrammarDimension[]>(DEFAULT_GRAMMAR_DIMENSIONS);
  const [llmConfig, setLlmConfig] = useState<LLMConfig>({
    provider: "mistral",
    apiKey: "",
    model: "mistral-small-latest",
  });

  // Re-hydrate user-scoped data whenever active user changes
  useEffect(() => {
    if (!user?.id) return;
    const uid = user.id;
    let isCurrent = true;

    // Load from user storage immediately
    const loadedProfile = loadUserProfile(uid);
    const loadedScaffolding = loadUserScaffolding(uid);
    const loadedFlashcards = loadUserFlashcards(uid);
    const loadedGrammar = loadUserGrammar(uid);
    const loadedLlm = loadUserLlmConfig(uid);

    setUserProfile(loadedProfile);
    setScaffolding(loadedScaffolding.scaffolding);
    setTtsSpeed(loadedScaffolding.ttsSpeed);
    setFlashcards(loadedFlashcards);
    setGrammarDimensions(loadedGrammar);
    setLlmConfig(loadedLlm);

    // If a valid LLM key is configured, dynamically generate live scenario on load
    if (loadedLlm.apiKey?.trim()) {
      apiClient
        .generateScenario({
          interest_domains: loadedProfile.interest_domains || [],
          daily_contexts: loadedProfile.daily_contexts || [],
          review_queue: [],
          all_vocabulary: [],
          cognitive_load_index: 0.2,
          month_phase: loadedProfile.cognitive_profile?.current_month_phase || 1,
          new_items_introduced_this_session: 0,
          llm_provider: loadedLlm.provider,
          llm_api_key: loadedLlm.apiKey.trim(),
          llm_model: loadedLlm.model?.trim(),
        })
        .then((res) => {
          if (isCurrent && res.success && res.data?.scenario) {
            setScenario(res.data.scenario);
            setFallbackUsed(res.data.fallback_used);
          }
        })
        .catch(() => {});
    }

    // Background sync from remote Supabase if online
    apiClient.fetchUserProfile(uid).then((res) => {
      if (isCurrent && res.success && res.data?.found && res.data.profile) {
        setUserProfile((prev) => ({
          ...prev,
          ...res.data!.profile,
          user_id: uid,
        }));
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [user?.id]);

  // Recompute retrievability and due card counts dynamically
  const isCardDue = (card: FlashcardItem) => {
    if (card.last_reviewed_at) {
      const elapsedDays = (Date.now() - new Date(card.last_reviewed_at).getTime()) / 86400000;
      const currentR = calculateRetrievability(elapsedDays, card.stability);
      if (currentR < 0.85) return true;
    }
    return new Date(card.next_review_due_at).getTime() <= Date.now();
  };

  const dueCardsCount = flashcards.filter(isCardDue).length;
  const masteredVocabCount = flashcards.filter((c) => !isCardDue(c) && c.consecutive_correct >= 2).length + 38;
  const learningVocabCount = flashcards.filter((c) => isCardDue(c) || c.consecutive_correct < 2).length;

  const [feedback, setFeedback] = useState<FeedbackPackage>({
    primary_message: "Ich habe das Modell heute sorgfältig optimiert.",
    grammar_correction: "Akkusativ: 'das Modell' (Neutrum)",
    rule_reminder: "Neuter noun taking 'das' in Nominative and Accusative singular.",
    pronunciation_note: "Achten Sie auf das kurze 'o' in Modell.",
    codeswitching_note: [],
  });

  const [scenario, setScenario] = useState<Scenario>({
    scenario_id: ensureUuid("sc-academic-01"),
    generated_at: new Date().toISOString(),
    domain_tag: "computational physics",
    context_tag: "lab collaboration",
    difficulty_level: "A2",
    target_grammar_concepts: ["PERFEKT_HABEN", "AKKUSATIV_OBJECT"],
    target_vocabulary: ["Modell", "Simulation", "optimieren"],
    scenario_premise: "You are presenting simulation results to your German-speaking research advisor at TUM.",
    scenario_premise_l1: "You are presenting simulation results to your German advisor.",
    dialogue_turns: [
      {
        speaker: "AI_AGENT",
        text_de: "Guten Morgen! Haben Sie das neue Modell für die Simulation vorbereitet?",
        text_l1: "Good morning! Have you prepared the new model for the simulation?",
        word_card_set: [
          { word_de: "Ich", grammatical_role: "SUBJECT", correct_position: 0 },
          { word_de: "habe", grammatical_role: "AUXILIARY_VERB", correct_position: 1 },
          { word_de: "das Modell", grammatical_role: "ACCUSATIVE_OBJECT", correct_position: 2 },
          { word_de: "heute", grammatical_role: "ADVERB_TIME", correct_position: 3 },
          { word_de: "optimiert", grammatical_role: "PAST_PARTICIPLE", correct_position: 4 },
        ],
      },
      {
        speaker: "AI_AGENT",
        text_de: "Ausgezeichnet. Wie sind die ersten Ergebnisse der Phasenraum-Analyse?",
        text_l1: "Excellent. How are the initial results of the phase-space analysis?",
        word_card_set: [
          { word_de: "Die Ergebnisse", grammatical_role: "SUBJECT", correct_position: 0 },
          { word_de: "zeigen", grammatical_role: "MAIN_VERB", correct_position: 1 },
          { word_de: "eine stabile", grammatical_role: "ACCUSATIVE_ADJECTIVE", correct_position: 2 },
          { word_de: "Konvergenz", grammatical_role: "ACCUSATIVE_OBJECT", correct_position: 3 },
        ],
      },
    ],
    review_concepts_embedded: ["SATZKLAMMER_V2"],
  });

  const [activeTurnIndex, setActiveTurnIndex] = useState<number>(0);
  const activeTurn = scenario.dialogue_turns[activeTurnIndex] || scenario.dialogue_turns[0];

  const dispatchEvent = (type: UIEventType) => {
    const res = transition(currentState, type);
    if (res.valid) {
      setCurrentState(res.to);
    }
  };

  const handleStartNextSession = async (configOverride?: LLMConfig) => {
    const activeConfig = configOverride || llmConfig;
    try {
      const res = await apiClient.generateScenario({
        interest_domains: userProfile.interest_domains || [],
        daily_contexts: userProfile.daily_contexts || [],
        review_queue: [],
        all_vocabulary: [],
        cognitive_load_index: 0.2,
        month_phase: userProfile.cognitive_profile?.current_month_phase || 1,
        new_items_introduced_this_session: 0,
        llm_provider: activeConfig.provider,
        llm_api_key: activeConfig.apiKey?.trim() || "",
        llm_model: activeConfig.model?.trim(),
        llm_config: activeConfig.apiKey?.trim() ? activeConfig : undefined,
      });

      if (res.success && res.data?.scenario) {
        setScenario(res.data.scenario);
        setFallbackUsed(res.data.fallback_used);
      }
    } catch (err) {
      console.warn("Failed to generate scenario dynamically:", err);
    }
    setActiveTurnIndex(0);
    setActiveNavTab("PRACTICE");
    setCurrentState("SESSION_PREVIEW");
  };

  const handleUpdateLlmConfig = async (newConfig: LLMConfig) => {
    setLlmConfig(newConfig);
    saveUserLlmConfig(user.id, newConfig);
    if (newConfig.apiKey?.trim()) {
      try {
        const res = await apiClient.generateScenario({
          interest_domains: userProfile.interest_domains || [],
          daily_contexts: userProfile.daily_contexts || [],
          review_queue: [],
          all_vocabulary: [],
          cognitive_load_index: 0.2,
          month_phase: userProfile.cognitive_profile?.current_month_phase || 1,
          new_items_introduced_this_session: 0,
          llm_provider: newConfig.provider,
          llm_api_key: newConfig.apiKey.trim(),
          llm_model: newConfig.model?.trim(),
          llm_config: newConfig,
        });
        if (res.success && res.data?.scenario) {
          setScenario(res.data.scenario);
          setFallbackUsed(res.data.fallback_used);
        }
      } catch (err) {
        console.warn("Failed to generate scenario after updating LLM config:", err);
      }
    }
  };

  const handleUpdateInterestAnchors = (newAnchors: string[]) => {
    const newDomains = newAnchors.map((label) => ({
      domain_label: label,
      domain_weight: 1.0,
      sub_topics: [],
      vocabulary_anchors: [],
    }));

    const updatedProfile: UserProfile = {
      ...userProfile,
      interest_domains: newDomains,
    };

    setUserProfile(updatedProfile);
    saveUserProfile(user.id, { interest_domains: newDomains });

    // Sync to backend Supabase
    apiClient.saveUserProfileFull(user.id, { interest_domains: newDomains });
  };

  const handleUpdateScaffolding = (newScaff: Partial<ScaffoldingConfig>) => {
    const merged = { ...scaffolding, ...newScaff };
    setScaffolding(merged);
    saveUserScaffolding(user.id, merged, ttsSpeed);

    // Sync to backend Supabase
    apiClient.saveUserProfileFull(user.id, {
      scaffolding_config: { ...merged, tts_speed: ttsSpeed } as any,
    });
  };

  const handleUpdateTtsSpeed = (speed: number) => {
    setTtsSpeed(speed);
    saveUserScaffolding(user.id, scaffolding, speed);

    // Sync to backend Supabase
    apiClient.saveUserProfileFull(user.id, {
      scaffolding_config: { ...scaffolding, tts_speed: speed } as any,
    });
  };

  const handleOralSubmission = async (transcript: string, latencyMs?: number) => {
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

      if (oralRes.data?.performance_record) {
        const fbRes = await apiClient.buildFeedback({
          action: "BUILD",
          performance: oralRes.data.performance_record as any,
          turn_text_de: activeTurn.text_de,
          llm_config: llmConfig.apiKey ? llmConfig : undefined,
        });

        if (fbRes.data?.feedback) {
          setFeedback(fbRes.data.feedback);
        }
      }
    } finally {
      setIsAnalyzingOral(false);
    }
  };

  const advanceTurnOrState = () => {
    if (activeTurnIndex < scenario.dialogue_turns.length - 1) {
      setActiveTurnIndex((prev) => prev + 1);
      dispatchEvent("USER_DISMISSES");
    } else {
      dispatchEvent("SESSION_COMPLETE");
    }
  };

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#0B0F17" }}>
      
      {/* Persistent Collapsible Navigation Sidebar with User Account Widget */}
      <SidebarNav
        activeTab={activeNavTab}
        onSelectTab={(tab) => {
          setActiveNavTab(tab);
          if (tab === "PRACTICE" && currentState === "ONBOARDING") {
            setCurrentState("SESSION_PREVIEW");
          }
        }}
        streakDays={streakDays}
        cefrLevel={userProfile.cefr_sub_level || "A2.2"}
        dueCardsCount={dueCardsCount}
        llmConfig={llmConfig}
      />

      {/* Main Content Workspace Area */}
      <main style={{ flex: 1, padding: "1.75rem 2rem", overflowY: "auto", minHeight: "100vh" }}>
        
        {/* API Warning Banner */}
        {apiWarning && (
          <div
            style={{
              background: "rgba(239, 68, 68, 0.15)",
              border: "1px solid #EF4444",
              color: "#fca5a5",
              padding: "0.75rem 1rem",
              borderRadius: "8px",
              marginBottom: "1rem",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "0.85rem",
            }}
          >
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
          <div
            style={{
              background: "rgba(99, 102, 241, 0.2)",
              border: "1px solid #6366F1",
              borderRadius: "12px",
              padding: "1rem 1.5rem",
              marginBottom: "1.5rem",
              display: "flex",
              alignItems: "center",
              gap: "1rem",
              color: "#ffffff",
            }}
          >
            <div style={{ fontSize: "1.5rem", animation: "spin 1.5s linear infinite" }}>🔄</div>
            <div>
              <div style={{ fontWeight: "700", fontSize: "0.95rem" }}>AI Morphosyntax Diagnostics Running...</div>
              <div style={{ fontSize: "0.8rem", color: "#9CA3AF" }}>
                Evaluating grammatical agreement, lexical match, and generating conversational recast.
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB ROUTING                                               */}
        {/* ========================================================= */}

        {/* 1. LEARNING HUB COCKPIT */}
        {activeNavTab === "HUB" && (
          <LearningHub
            userProfile={userProfile}
            activeScenario={scenario}
            dueCardsCount={dueCardsCount}
            masteredVocabCount={masteredVocabCount}
            learningVocabCount={learningVocabCount}
            grammarDimensions={grammarDimensions}
            streakDays={streakDays}
            flashcards={flashcards}
            onUpdateInterestAnchors={handleUpdateInterestAnchors}
            onStartScenario={() => {
              setActiveNavTab("PRACTICE");
              setCurrentState("SESSION_PREVIEW");
            }}
            onPracticeWeakness={(conceptId) => {
              setActiveNavTab("PRACTICE");
              setCurrentState("SESSION_PREVIEW");
            }}
            onOpenFlashcards={() => setActiveNavTab("FLASHCARDS")}
            onOpenSandbox={() => setActiveNavTab("SANDBOX")}
            onOpenTutor={() => setActiveNavTab("TUTOR")}
          />
        )}

        {/* 2. FLASHCARD BANK & VISUAL RULES */}
        {activeNavTab === "FLASHCARDS" && (
          <FlashcardBank
            initialCards={flashcards}
            onBackToHub={() => setActiveNavTab("HUB")}
            onUpdateCard={(updated) => {
              setFlashcards((prev) => {
                const nextList = prev.map((c) => (c.id === updated.id ? updated : c));
                saveUserFlashcards(user.id, nextList);
                return nextList;
              });
            }}
          />
        )}

        {/* 3. AI GERMAN TUTOR CHAT */}
        {activeNavTab === "TUTOR" && (
          <TutorChat
            llmConfig={llmConfig}
            onBackToHub={() => setActiveNavTab("HUB")}
            onAddExtractedVocab={(item) => {
              const newCard: FlashcardItem = {
                id: `fc-${Date.now()}`,
                word_de: item.lemma_de,
                lemma_de: item.lemma_de.replace(/^(der|die|das)\s+/i, ""),
                gender: item.gender as any,
                part_of_speech: item.part_of_speech || "German Constituent",
                meaning_l1: item.meaning_l1,
                sample_sentence_de: item.example_de || `Beispiel für ${item.lemma_de}`,
                sample_sentence_l1: item.example_l1 || `Example for ${item.lemma_de}`,
                rule_explanation: `Linguistically extracted via AI German Tutor discussion.`,
                cefr_level: "A2",
                stability: 1.0,
                ease_factor: 2.5,
                interval_days: 1,
                consecutive_correct: 0,
                total_reviews: 0,
                retrievability: 1.0,
                last_reviewed_at: new Date().toISOString(),
                next_review_due_at: new Date().toISOString(),
              };
              setFlashcards((prev) => {
                const nextList = [newCard, ...prev];
                saveUserFlashcards(user.id, nextList);
                return nextList;
              });
            }}
          />
        )}

        {/* 4. CONVERSATION SANDBOX (SPEECH ROLEPLAY) */}
        {activeNavTab === "SANDBOX" && (
          <ConversationSandbox
            llmConfig={llmConfig}
            onBackToHub={() => setActiveNavTab("HUB")}
          />
        )}

        {/* 5. SETTINGS & AI LLM PROVIDERS */}
        {activeNavTab === "SETTINGS" && (
          <SettingsState
            scaffolding={scaffolding}
            ttsSpeed={ttsSpeed}
            llmConfig={llmConfig}
            interestAnchors={userProfile.interest_domains?.map((d) => d.domain_label) || []}
            onUpdateScaffolding={handleUpdateScaffolding}
            onUpdateTtsSpeed={handleUpdateTtsSpeed}
            onUpdateLlmConfig={handleUpdateLlmConfig}
            onUpdateInterestAnchors={handleUpdateInterestAnchors}
            onBack={() => setActiveNavTab("HUB")}
          />
        )}

        {/* 6. PRACTICE WORKOUT (6-Turn Scenario Loop) */}
        {activeNavTab === "PRACTICE" && (
          <div>
            {currentState === "SESSION_PREVIEW" && (
              <SessionPreviewState
                scenario={scenario}
                fallbackUsed={fallbackUsed}
                onConfirmReady={() => {
                  dispatchEvent("USER_CONFIRMS_READY");
                }}
                onRegenerateScenario={() => handleStartNextSession()}
                onOpenSettings={() => setActiveNavTab("SETTINGS")}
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
                sentenceL1={scaffolding.show_l1_translation ? activeTurn.text_l1 : undefined}
                onYes={() => {
                  if (activeTurn.speaker === "AI_AGENT" && activeTurnIndex + 1 < scenario.dialogue_turns.length) {
                    const nextTurn = scenario.dialogue_turns[activeTurnIndex + 1];
                    if (nextTurn.speaker === "USER") {
                      setActiveTurnIndex((prev) => prev + 1);
                      setCurrentState("KINESTHETIC_WORDCARD");
                      return;
                    }
                  }
                  dispatchEvent("USER_SELECTS_YES");
                }}
                onReplay={() => dispatchEvent("USER_SELECTS_REPLAY")}
                onExplain={() => dispatchEvent("USER_SELECTS_EXPLAIN")}
              />
            )}

            {currentState === "ANALYTIC_BREAKDOWN" && (
              <AnalyticBreakdownState
                turn={activeTurn}
                onComplete={() => {
                  if (activeTurn.speaker === "AI_AGENT" && activeTurnIndex + 1 < scenario.dialogue_turns.length) {
                    const nextTurn = scenario.dialogue_turns[activeTurnIndex + 1];
                    if (nextTurn.speaker === "USER") {
                      setActiveTurnIndex((prev) => prev + 1);
                      setCurrentState("KINESTHETIC_WORDCARD");
                      return;
                    }
                  }
                  dispatchEvent("BREAKDOWN_COMPLETE");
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
                  meanLatencyMs: userProfile.cognitive_profile?.average_processing_lag_ms || 2200,
                  accuracyPercentage: 94,
                  wordsReviewed: scenario.target_vocabulary?.length || 3,
                  newItemsLearned: 2,
                  newWords: [
                    { word_de: "das Modell", meaning_l1: "the model", gender: "NEUT" },
                    { word_de: "die Simulation", meaning_l1: "the simulation", gender: "FEM" },
                  ],
                  grammarConceptsPracticed: scenario.target_grammar_concepts,
                }}
                onStartNextSession={() => {
                  setGrammarDimensions((prev) => {
                    const nextDims = prev.map((dim) => {
                      const practiced = scenario.target_grammar_concepts.some((g) =>
                        g.toLowerCase().includes(dim.id.toLowerCase()) ||
                        dim.name.toLowerCase().includes(g.toLowerCase()) ||
                        dim.description.toLowerCase().includes(g.toLowerCase())
                      );
                      if (practiced) {
                        return { ...dim, score: updateMasteryScore(dim.score, 0.95) };
                      }
                      return dim;
                    });
                    saveUserGrammar(user.id, nextDims);
                    return nextDims;
                  });
                  handleStartNextSession();
                }}
                onExit={() => {
                  setGrammarDimensions((prev) => {
                    const nextDims = prev.map((dim) => {
                      const practiced = scenario.target_grammar_concepts.some((g) =>
                        g.toLowerCase().includes(dim.id.toLowerCase()) ||
                        dim.name.toLowerCase().includes(g.toLowerCase()) ||
                        dim.description.toLowerCase().includes(g.toLowerCase())
                      );
                      if (practiced) {
                        return { ...dim, score: updateMasteryScore(dim.score, 0.95) };
                      }
                      return dim;
                    });
                    saveUserGrammar(user.id, nextDims);
                    return nextDims;
                  });
                  setActiveNavTab("HUB");
                }}
              />
            )}
          </div>
        )}

      </main>
    </div>
  );
}

export default function Home() {
  return (
    <AuthProvider>
      <LangFlowApp />
    </AuthProvider>
  );
}
