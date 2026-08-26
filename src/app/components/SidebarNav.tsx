"use client";

import React, { useState } from "react";
import type { LLMConfig } from "@/lib/scenario/llmClient";
import { UserAccountMenu } from "./UserAccountMenu";

export type NavTab = "HUB" | "PRACTICE" | "SANDBOX" | "FLASHCARDS" | "TUTOR" | "SETTINGS";

interface SidebarNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  streakDays: number;
  cefrLevel: string;
  dueCardsCount: number;
  llmConfig: LLMConfig;
}

export function SidebarNav({
  activeTab,
  onSelectTab,
  streakDays,
  cefrLevel,
  dueCardsCount,
  llmConfig,
}: SidebarNavProps) {
  const [collapsed, setCollapsed] = useState(false);

  const navItems: Array<{ id: NavTab; label: string; icon: string; badge?: string | number }> = [
    { id: "HUB", label: "Learning Hub", icon: "🏠" },
    { id: "PRACTICE", label: "Practice Workout", icon: "🗂️" },
    { id: "SANDBOX", label: "Conversation Sandbox", icon: "🎙️" },
    { id: "FLASHCARDS", label: "Flashcard Bank", icon: "📖", badge: dueCardsCount > 0 ? `${dueCardsCount}` : undefined },
    { id: "TUTOR", label: "AI German Tutor", icon: "💬" },
    { id: "SETTINGS", label: "Settings & Models", icon: "⚙️" },
  ];

  return (
    <aside
      style={{
        width: collapsed ? "76px" : "260px",
        transition: "width 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
        background: "rgba(15, 23, 42, 0.85)",
        backdropFilter: "blur(20px)",
        borderRight: "1px solid rgba(255, 255, 255, 0.08)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "1.25rem 0.75rem",
        zIndex: 40,
        position: "relative",
        userSelect: "none",
        minHeight: "100vh",
      }}
    >
      {/* Top Section: Brand & Collapse Toggle */}
      <div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: collapsed ? "center" : "space-between",
            padding: "0 0.5rem 1.5rem 0.5rem",
            borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
            marginBottom: "1.25rem",
          }}
        >
          {!collapsed && (
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <div
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "8px",
                  background: "linear-gradient(135deg, #6366F1, #10B981)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: "900",
                  color: "#ffffff",
                  fontSize: "1rem",
                  boxShadow: "0 0 16px rgba(99, 102, 241, 0.4)",
                }}
              >
                DE
              </div>
              <div>
                <div style={{ fontWeight: "800", fontSize: "1.05rem", color: "#F9FAFB", letterSpacing: "-0.02em" }}>
                  LangFlow
                </div>
                <div style={{ fontSize: "0.7rem", color: "#9CA3AF" }}>Deutsch V2</div>
              </div>
            </div>
          )}

          <button
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            style={{
              background: "rgba(255, 255, 255, 0.05)",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              borderRadius: "6px",
              color: "#9CA3AF",
              cursor: "pointer",
              padding: "0.35rem 0.45rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "0.85rem",
            }}
          >
          </button>
        </div>

        {/* User Account / Multi-Tenant Widget */}
        {!collapsed && <UserAccountMenu />}

        {/* Navigation Items */}
        <nav style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                title={collapsed ? item.label : undefined}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.85rem",
                  padding: collapsed ? "0.75rem" : "0.75rem 1rem",
                  borderRadius: "10px",
                  border: isActive ? "1px solid rgba(99, 102, 241, 0.5)" : "1px solid transparent",
                  background: isActive
                    ? "linear-gradient(135deg, rgba(99, 102, 241, 0.22), rgba(16, 185, 129, 0.1))"
                    : "transparent",
                  color: isActive ? "#ffffff" : "#9CA3AF",
                  fontWeight: isActive ? "600" : "500",
                  fontSize: "0.88rem",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  justifyContent: collapsed ? "center" : "flex-start",
                  position: "relative",
                  textAlign: "left",
                }}
              >
                <span style={{ fontSize: "1.15rem", flexShrink: 0 }}>{item.icon}</span>
                {!collapsed && <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.label}</span>}
                {item.badge && (
                  <span
                    style={{
                      background: "#EF4444",
                      color: "#ffffff",
                      fontSize: "0.68rem",
                      fontWeight: "700",
                      padding: "0.15rem 0.45rem",
                      borderRadius: "10px",
                      marginLeft: "auto",
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Status Ribbon & Pills */}
      <div
        style={{
          borderTop: "1px solid rgba(255, 255, 255, 0.06)",
          paddingTop: "1rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.6rem",
        }}
      >
        {!collapsed ? (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  fontSize: "0.75rem",
                  color: "#F59E0B",
                  fontWeight: "700",
                  background: "rgba(245, 158, 11, 0.15)",
                  padding: "0.25rem 0.5rem",
                  borderRadius: "6px",
                  border: "1px solid rgba(245, 158, 11, 0.3)",
                }}
              >
                🔥 {streakDays}d Streak
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  fontSize: "0.75rem",
                  color: "#10B981",
                  fontWeight: "700",
                  background: "rgba(16, 185, 129, 0.15)",
                  padding: "0.25rem 0.5rem",
                  borderRadius: "6px",
                  border: "1px solid rgba(16, 185, 129, 0.3)",
                }}
              >
                🎓 {cefrLevel}
              </div>
            </div>

            <div
              style={{
                fontSize: "0.72rem",
                color: "#6366F1",
                background: "rgba(99, 102, 241, 0.12)",
                padding: "0.3rem 0.5rem",
                borderRadius: "6px",
                border: "1px solid rgba(99, 102, 241, 0.25)",
                display: "flex",
                alignItems: "center",
                gap: "0.4rem",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              <span>⚡</span>
              <span suppressHydrationWarning style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                {llmConfig.provider.toUpperCase()}: {llmConfig.model}
              </span>
            </div>
          </>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem" }}>
            <span title={`${streakDays} Day Streak`} style={{ fontSize: "0.85rem" }}>🔥</span>
            <span title={`CEFR Level: ${cefrLevel}`} style={{ fontSize: "0.75rem", fontWeight: "700", color: "#10B981" }}>
              {cefrLevel}
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}
