"use client";

import React, { useState, useEffect, useRef } from "react";

interface OralActiveStateProps {
  targetText: string;
  onSpeechComplete: (transcript: string, latencyMs: number) => void;
  onTimeout: () => void;
  onAbandon: () => void;
}

export const OralActiveState: React.FC<OralActiveStateProps> = ({
  targetText,
  onSpeechComplete,
  onTimeout,
  onAbandon,
}) => {
  const [recordingTime, setRecordingTime] = useState<number>(0);
  const [transcript, setTranscript] = useState<string>("");
  const [isListening, setIsListening] = useState<boolean>(false);
  const [micActive, setMicActive] = useState<boolean>(false);
  const [frequencies, setFrequencies] = useState<number[]>([20, 30, 25, 45, 35, 50, 30, 40, 25, 35, 20, 30]);
  const [submissionWarning, setSubmissionWarning] = useState<string | null>(null);

  const startTimeRef = useRef<number>(Date.now());
  const recognitionRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);

  // Initialize Speech Recognition & Web Audio Visualizer
  useEffect(() => {
    startTimeRef.current = Date.now();

    // 1. Web Speech Recognition API
    const SpeechRecognition =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = "de-DE";
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          setIsListening(true);
        };

        recognition.onresult = (event: any) => {
          let currentTranscript = "";
          for (let i = 0; i < event.results.length; i++) {
            currentTranscript += event.results[i][0].transcript;
          }
          if (currentTranscript.trim()) {
            setTranscript(currentTranscript);
            setSubmissionWarning(null);
          }
        };

        recognition.onerror = (event: any) => {
          console.warn("Speech recognition notice:", event.error);
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognition.start();
        recognitionRef.current = recognition;
      } catch (err) {
        console.warn("SpeechRecognition init error:", err);
      }
    }

    // 2. Web Audio Analyser for dynamic waveform
    if (typeof window !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          streamRef.current = stream;
          setMicActive(true);

          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioContextClass) {
            const ctx = new AudioContextClass();
            audioContextRef.current = ctx;

            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 64;
            source.connect(analyser);

            const bufferLength = analyser.frequencyBinCount;
            const dataArray = new Uint8Array(bufferLength);

            const updateVisualizer = () => {
              analyser.getByteFrequencyData(dataArray);
              const bars: number[] = [];
              const step = Math.floor(bufferLength / 12) || 1;

              for (let i = 0; i < 12; i++) {
                const val = dataArray[i * step] || 0;
                // Scale 0-255 to 15-100%
                const scaled = Math.max(15, Math.min(100, (val / 255) * 100 * 1.5));
                bars.push(scaled);
              }
              setFrequencies(bars);
              animFrameRef.current = requestAnimationFrame(updateVisualizer);
            };

            updateVisualizer();
          }
        })
        .catch((err) => {
          console.warn("Microphone access notice:", err);
          setMicActive(false);
        });
    }

    // 3. Timeout countdown timer
    const timer = setInterval(() => {
      setRecordingTime((prev) => {
        if (prev >= 15) {
          clearInterval(timer);
          onTimeout();
          return prev;
        }
        return prev + 1;
      });
    }, 1000);

    return () => {
      clearInterval(timer);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (_) {}
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        try {
          audioContextRef.current.close();
        } catch (_) {}
      }
    };
  }, [onTimeout]);

  const handleFinishRecording = () => {
    const finalTranscript = transcript.trim();
    if (!finalTranscript) {
      if (!submissionWarning) {
        setSubmissionWarning("Please speak into your microphone or type your response above.");
        return;
      }
    }

    // Clean up media
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_) {}
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }

    const latency = Date.now() - startTimeRef.current;
    onSpeechComplete(finalTranscript, latency);
  };

  return (
    <div className="glass-panel-elevated" style={{ padding: "2.5rem", maxWidth: "750px", margin: "0 auto", textAlign: "center" }}>
      
      {/* Live Mic Badge */}
      <div style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.5rem",
        background: micActive ? "rgba(244, 63, 94, 0.2)" : "rgba(99, 102, 241, 0.2)",
        border: micActive ? "1px solid var(--accent-rose)" : "1px solid var(--accent-primary)",
        color: micActive ? "#fecdd3" : "#c7d2fe",
        padding: "0.4rem 1rem",
        borderRadius: "20px",
        fontSize: "0.85rem",
        fontWeight: "700",
        marginBottom: "1.5rem"
      }}>
        <div style={{
          width: "10px",
          height: "10px",
          borderRadius: "50%",
          background: micActive ? "var(--accent-rose)" : "var(--accent-primary)",
          animation: micActive ? "pulseGlow 1s infinite" : "none"
        }} />
        {micActive ? (isListening ? "MICROPHONE LIVE — SPEAKING GERMAN" : "MICROPHONE ACTIVE — SPEAK NOW") : "VOICE RECOGNITION READY"}
      </div>

      <div style={{ fontSize: "1.3rem", fontWeight: "700", color: "#ffffff", marginBottom: "1.5rem" }}>
        "{targetText}"
      </div>

      {/* Dynamic Waveform Frequency Display */}
      <div style={{
        height: "80px",
        background: "rgba(0,0,0,0.4)",
        borderRadius: "14px",
        border: "1px solid var(--border-color)",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        gap: "6px",
        padding: "0 2rem 1rem 2rem",
        marginBottom: "1.5rem"
      }}>
        {frequencies.map((h, idx) => (
          <div
            key={idx}
            style={{
              width: "6px",
              height: `${h}%`,
              background: "linear-gradient(to top, var(--accent-primary), var(--accent-rose))",
              borderRadius: "3px",
              transition: "height 0.08s ease"
            }}
          />
        ))}
      </div>

      {/* Live STT Transcript Field */}
      <div style={{ marginBottom: "1rem" }}>
        <input
          type="text"
          placeholder="Your spoken transcript will appear here (or type manually)..."
          value={transcript}
          onChange={(e) => {
            setTranscript(e.target.value);
            setSubmissionWarning(null);
          }}
          style={{
            width: "100%",
            padding: "0.85rem 1rem",
            borderRadius: "12px",
            background: "rgba(0,0,0,0.3)",
            border: submissionWarning ? "1px solid var(--accent-rose)" : "1px solid var(--border-color)",
            color: "#ffffff",
            fontSize: "1rem",
            textAlign: "center"
          }}
        />
      </div>

      {submissionWarning && (
        <div style={{ color: "var(--accent-rose)", fontSize: "0.85rem", marginBottom: "1.25rem", fontWeight: "600" }}>
          ⚠️ {submissionWarning}
        </div>
      )}

      {/* Control Buttons */}
      <div style={{ display: "flex", justifyContent: "center", gap: "1rem" }}>
        <button
          onClick={handleFinishRecording}
          style={{
            padding: "0.9rem 2.25rem",
            borderRadius: "12px",
            background: "linear-gradient(135deg, var(--accent-emerald), #059669)",
            border: "none",
            color: "#ffffff",
            fontWeight: "700",
            fontSize: "1rem",
            cursor: "pointer",
            boxShadow: "0 4px 14px rgba(16, 185, 129, 0.4)"
          }}
        >
          ✓ Finish & Submit Speech
        </button>

        <button
          onClick={onAbandon}
          style={{
            padding: "0.9rem 1.5rem",
            borderRadius: "12px",
            background: "rgba(255,255,255,0.08)",
            border: "1px solid var(--border-color)",
            color: "var(--text-muted)",
            fontSize: "0.95rem",
            cursor: "pointer"
          }}
        >
          Switch to Text Input
        </button>
      </div>

    </div>
  );
};
