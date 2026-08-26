import { describe, it, expect, beforeEach } from "vitest";

// Mock localStorage for Node test runner
class LocalStorageMock {
  store: Record<string, string> = {};
  clear() {
    this.store = {};
  }
  getItem(key: string) {
    return this.store[key] || null;
  }
  setItem(key: string, value: string) {
    this.store[key] = String(value);
  }
  removeItem(key: string) {
    delete this.store[key];
  }
}

const mockStorage = new LocalStorageMock();
(globalThis as any).localStorage = mockStorage;
(globalThis as any).window = { localStorage: mockStorage };

import { authClient, createGuestUser, getStoredSession, saveStoredSession } from "@/lib/auth/authClient";
import { migrateGuestDataToUser, saveUserProfile, loadUserProfile } from "@/lib/storage/userStorage";

describe("Phase 1: User Authentication & Guest Mode Engine", () => {
  beforeEach(() => {
    mockStorage.clear();
  });

  it("generates a valid Guest User with UUID and metadata", () => {
    const guest = createGuestUser();
    expect(guest.isGuest).toBe(true);
    expect(guest.email).toBe("guest@langflow.local");
    expect(guest.id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(guest.displayName).toBe("Guest Explorer");
  });

  it("stores and retrieves auth session from localStorage", () => {
    const guest = createGuestUser();
    saveStoredSession({ user: guest });

    const retrieved = getStoredSession();
    expect(retrieved).not.toBeNull();
    expect(retrieved?.user.id).toBe(guest.id);
    expect(retrieved?.user.isGuest).toBe(true);
  });

  it("signs up a new user and sets persistent session", async () => {
    const res = await authClient.signUp({
      email: "scholar@tum.de",
      password: "GermanPassword!123",
      displayName: "Dr. Weber",
    });

    expect(res.error).toBeNull();
    expect(res.user).not.toBeNull();
    expect(res.user?.email).toBe("scholar@tum.de");
    expect(res.user?.displayName).toBe("Dr. Weber");
    expect(res.user?.isGuest).toBe(false);

    const session = getStoredSession();
    expect(session?.user.email).toBe("scholar@tum.de");
  });

  it("signs in an existing user with valid email", async () => {
    const res = await authClient.signIn({
      email: "physicist@mpg.de",
      password: "SecretPassword!123",
    });

    expect(res.error).toBeNull();
    expect(res.user?.email).toBe("physicist@mpg.de");
    expect(res.user?.isGuest).toBe(false);
  });

  it("rejects invalid email formats gracefully with descriptive error", async () => {
    const res = await authClient.signIn({
      email: "invalid-email",
    });

    expect(res.user).toBeNull();
    expect(res.error?.message).toContain("valid email");
  });

  it("migrates guest data smoothly when transitioning to registered user", () => {
    const guestId = "00000000-0000-0000-0000-000000000001";
    const userId = "00000000-0000-0000-0000-000000000002";

    // Create guest interest anchors
    saveUserProfile(guestId, {
      interest_domains: [
        { domain_label: "quantum optics", domain_weight: 0.95, sub_topics: ["lasers"], vocabulary_anchors: ["Laser"] },
      ],
    });

    // Migrate
    migrateGuestDataToUser(guestId, userId);

    // Verify user received guest anchors
    const userProf = loadUserProfile(userId);
    expect(userProf.interest_domains.length).toBe(1);
    expect(userProf.interest_domains[0].domain_label).toBe("quantum optics");
  });
});
