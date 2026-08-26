"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { AuthModal } from "./AuthModal";

export const UserAccountMenu: React.FC = () => {
  const { user, isGuest, signOut } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const displayName = mounted ? (user.displayName || user.email) : "Guest Explorer";
  const initials = mounted
    ? (user.displayName
      ? user.displayName.slice(0, 2).toUpperCase()
      : user.email
        ? user.email.slice(0, 2).toUpperCase()
        : "GE")
    : "GE";

  return (
    <>
      <div
        style={{
          background: "rgba(255, 255, 255, 0.04)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "12px",
          padding: "0.75rem",
          marginBottom: "1rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.5rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", overflow: "hidden" }}>
          <div
            suppressHydrationWarning
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "50%",
              background: isGuest
                ? "linear-gradient(135deg, #6B7280 0%, #4B5563 100%)"
                : "linear-gradient(135deg, #4F46E5 0%, #3B82F6 100%)",
              color: "#FFFFFF",
              fontSize: "0.78rem",
              fontWeight: "800",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {initials}
          </div>

          <div style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <div
              suppressHydrationWarning
              style={{
                color: "#F3F4F6",
                fontWeight: "700",
                fontSize: "0.82rem",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {displayName}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
              <span
                style={{
                  display: "inline-block",
                  width: "6px",
                  height: "6px",
                  borderRadius: "50%",
                  backgroundColor: isGuest ? "#F59E0B" : "#10B981",
                }}
              />
              <span suppressHydrationWarning style={{ fontSize: "0.7rem", color: isGuest ? "#FBBF24" : "#6EE7B7" }}>
                {isGuest ? "Guest Profile" : "Cloud Sync Active"}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAuthModal(true)}
          style={{
            background: isGuest ? "rgba(99, 102, 241, 0.2)" : "rgba(255, 255, 255, 0.08)",
            border: `1px solid ${isGuest ? "rgba(99, 102, 241, 0.4)" : "rgba(255, 255, 255, 0.12)"}`,
            color: isGuest ? "#A5B4FC" : "#D1D5DB",
            borderRadius: "6px",
            fontSize: "0.72rem",
            fontWeight: "700",
            padding: "0.3rem 0.6rem",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          {isGuest ? "Sign In" : "Account"}
        </button>
      </div>

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </>
  );
};
