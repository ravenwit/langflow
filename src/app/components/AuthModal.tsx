"use client";

import React, { useState } from "react";
import { useAuth } from "@/lib/auth/AuthContext";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const { user, isGuest, signIn, signUp, signOut, continueAsGuest } = useAuth();
  const [tab, setTab] = useState<"SIGN_IN" | "SIGN_UP">("SIGN_IN");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);

    try {
      if (tab === "SIGN_IN") {
        const res = await signIn({ email, password });
        if (res.success) {
          setSuccessMsg("Signed in successfully!");
          setTimeout(() => {
            onClose();
          }, 800);
        } else {
          setErrorMsg(res.error || "Invalid credentials.");
        }
      } else {
        const res = await signUp({ email, password, displayName });
        if (res.success) {
          setSuccessMsg("Account created! Progress synced.");
          setTimeout(() => {
            onClose();
          }, 800);
        } else {
          setErrorMsg(res.error || "Account creation failed.");
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "An unexpected authentication error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGuest = () => {
    continueAsGuest();
    onClose();
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0, 0, 0, 0.75)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        padding: "1rem",
      }}
    >
      <div
        style={{
          background: "linear-gradient(135deg, #111827 0%, #1F2937 100%)",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          borderRadius: "20px",
          width: "100%",
          maxWidth: "460px",
          padding: "2rem",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
          color: "#FFFFFF",
          position: "relative",
        }}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          style={{
            position: "absolute",
            top: "1.25rem",
            right: "1.25rem",
            background: "rgba(255, 255, 255, 0.06)",
            border: "none",
            borderRadius: "50%",
            width: "32px",
            height: "32px",
            color: "#9CA3AF",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "0.9rem",
          }}
        >
          ✕
        </button>

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: "1.5rem" }}>
          <div style={{ fontSize: "2rem", marginBottom: "0.4rem" }}>🇩🇪</div>
          <h2 style={{ fontSize: "1.4rem", fontWeight: "800", color: "#F9FAFB", letterSpacing: "-0.01em" }}>
            {tab === "SIGN_IN" ? "Sign In to LangFlow" : "Create Scholar Account"}
          </h2>
          <p style={{ color: "#9CA3AF", fontSize: "0.82rem", marginTop: "0.25rem" }}>
            Multi-tenant data isolation & persistent Spaced Repetition sync
          </p>
        </div>

        {/* Tab Toggle */}
        <div
          style={{
            display: "flex",
            background: "rgba(0, 0, 0, 0.3)",
            padding: "0.25rem",
            borderRadius: "10px",
            marginBottom: "1.5rem",
            border: "1px solid rgba(255, 255, 255, 0.05)",
          }}
        >
          <button
            type="button"
            onClick={() => {
              setTab("SIGN_IN");
              setErrorMsg(null);
            }}
            style={{
              flex: 1,
              padding: "0.5rem",
              borderRadius: "8px",
              border: "none",
              background: tab === "SIGN_IN" ? "rgba(99, 102, 241, 0.3)" : "transparent",
              color: tab === "SIGN_IN" ? "#FFFFFF" : "#9CA3AF",
              fontWeight: "700",
              fontSize: "0.85rem",
              cursor: "pointer",
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("SIGN_UP");
              setErrorMsg(null);
            }}
            style={{
              flex: 1,
              padding: "0.5rem",
              borderRadius: "8px",
              border: "none",
              background: tab === "SIGN_UP" ? "rgba(99, 102, 241, 0.3)" : "transparent",
              color: tab === "SIGN_UP" ? "#FFFFFF" : "#9CA3AF",
              fontWeight: "700",
              fontSize: "0.85rem",
              cursor: "pointer",
            }}
          >
            Register New
          </button>
        </div>

        {/* Error / Success Alerts */}
        {errorMsg && (
          <div
            style={{
              background: "rgba(239, 68, 68, 0.15)",
              border: "1px solid #EF4444",
              borderRadius: "10px",
              padding: "0.75rem",
              color: "#FCA5A5",
              fontSize: "0.82rem",
              marginBottom: "1rem",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <span>⚠️</span>
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div
            style={{
              background: "rgba(16, 185, 129, 0.15)",
              border: "1px solid #10B981",
              borderRadius: "10px",
              padding: "0.75rem",
              color: "#6EE7B7",
              fontSize: "0.82rem",
              marginBottom: "1rem",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <span>✓</span>
            <span>{successMsg}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {tab === "SIGN_UP" && (
            <div>
              <label style={{ display: "block", fontSize: "0.78rem", color: "#D1D5DB", fontWeight: "600", marginBottom: "0.3rem" }}>
                Full Name / Scholar Alias
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Dr. Schmidt"
                style={{
                  width: "100%",
                  background: "rgba(0, 0, 0, 0.4)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  borderRadius: "8px",
                  padding: "0.6rem 0.8rem",
                  color: "#FFFFFF",
                  fontSize: "0.9rem",
                  outline: "none",
                }}
              />
            </div>
          )}

          <div>
            <label style={{ display: "block", fontSize: "0.78rem", color: "#D1D5DB", fontWeight: "600", marginBottom: "0.3rem" }}>
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="scholar@university.de"
              style={{
                width: "100%",
                background: "rgba(0, 0, 0, 0.4)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                borderRadius: "8px",
                padding: "0.6rem 0.8rem",
                color: "#FFFFFF",
                fontSize: "0.9rem",
                outline: "none",
              }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontSize: "0.78rem", color: "#D1D5DB", fontWeight: "600", marginBottom: "0.3rem" }}>
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              style={{
                width: "100%",
                background: "rgba(0, 0, 0, 0.4)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                borderRadius: "8px",
                padding: "0.6rem 0.8rem",
                color: "#FFFFFF",
                fontSize: "0.9rem",
                outline: "none",
              }}
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              marginTop: "0.5rem",
              background: "linear-gradient(135deg, #4F46E5 0%, #3B82F6 100%)",
              border: "none",
              borderRadius: "10px",
              padding: "0.75rem",
              color: "#FFFFFF",
              fontWeight: "700",
              fontSize: "0.92rem",
              cursor: isSubmitting ? "not-allowed" : "pointer",
              opacity: isSubmitting ? 0.7 : 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.5rem",
            }}
          >
            {isSubmitting ? "Authenticating..." : tab === "SIGN_IN" ? "Sign In & Sync" : "Create Account & Migrate"}
          </button>
        </form>

        {/* Divider */}
        <div style={{ display: "flex", alignItems: "center", margin: "1.25rem 0", color: "#6B7280", fontSize: "0.75rem" }}>
          <div style={{ flex: 1, height: "1px", background: "rgba(255, 255, 255, 0.08)" }} />
          <span style={{ padding: "0 0.5rem" }}>OR</span>
          <div style={{ flex: 1, height: "1px", background: "rgba(255, 255, 255, 0.08)" }} />
        </div>

        {/* Guest Action */}
        <button
          type="button"
          onClick={handleGuest}
          style={{
            width: "100%",
            background: "rgba(255, 255, 255, 0.05)",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            borderRadius: "10px",
            padding: "0.6rem",
            color: "#D1D5DB",
            fontSize: "0.82rem",
            fontWeight: "600",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.4rem",
          }}
        >
          <span>👤</span>
          <span>Continue in Guest / Offline Mode</span>
        </button>

        {/* Active Session Info if already logged in */}
        {!isGuest && (
          <div style={{ marginTop: "1rem", textAlign: "center", fontSize: "0.78rem", color: "#9CA3AF" }}>
            Currently signed in as <strong style={{ color: "#6EE7B7" }}>{user.email}</strong>.
            <button
              onClick={() => {
                signOut();
                onClose();
              }}
              style={{
                marginLeft: "0.5rem",
                background: "transparent",
                border: "none",
                color: "#EF4444",
                cursor: "pointer",
                fontWeight: "700",
                textDecoration: "underline",
              }}
            >
              Sign Out
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
