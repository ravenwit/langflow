import { createClient } from "@supabase/supabase-js";
import { generateUuid, ensureUuid, toDeterministicUuid } from "@/lib/utils/uuid";
import type { AuthUser, AuthSession, LoginCredentials, SignUpCredentials, AuthError } from "./types";

if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = class {} as any;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-key";
const isConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
  !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("placeholder")
);

export const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

const AUTH_STORAGE_KEY = "langflow_auth_session";

type AuthListener = (session: AuthSession | null) => void;
const listeners: Set<AuthListener> = new Set();

function notifyListeners(session: AuthSession | null) {
  listeners.forEach((listener) => {
    try {
      listener(session);
    } catch (err) {
      console.error("Auth listener error:", err);
    }
  });
}

const GUEST_ID_KEY = "langflow_persistent_guest_id";

export function getOrCreatePersistentGuestId(): string {
  if (typeof window === "undefined") return "00000000-0000-4000-8000-000000000001";
  try {
    let id = localStorage.getItem(GUEST_ID_KEY);
    if (!id) {
      id = ensureUuid(generateUuid());
      localStorage.setItem(GUEST_ID_KEY, id);
    }
    return ensureUuid(id);
  } catch {
    return "00000000-0000-4000-8000-000000000001";
  }
}

export function createGuestUser(): AuthUser {
  const guestId = getOrCreatePersistentGuestId();
  return {
    id: guestId,
    email: "guest@langflow.local",
    displayName: "Guest Explorer",
    isGuest: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    lastLoginAt: new Date().toISOString(),
  };
}

export function getStoredSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.user && parsed.user.id) {
      parsed.user.id = ensureUuid(parsed.user.id);
      return parsed as AuthSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession | null): void {
  if (typeof window === "undefined") return null as any;
  try {
    if (session) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
    notifyListeners(session);
  } catch (err) {
    console.error("Failed to save auth session to storage:", err);
  }
}

export const authClient = {
  async getCurrentSession(): Promise<AuthSession | null> {
    // 1. Check client storage first for instant synchronous load
    const stored = getStoredSession();
    if (stored) return stored;

    // 2. If Supabase is configured, check live Supabase session
    if (isConfigured) {
      try {
        const { data, error } = await supabaseAuth.auth.getSession();
        if (data?.session?.user && !error) {
          const user: AuthUser = {
            id: ensureUuid(data.session.user.id),
            email: data.session.user.email || "user@langflow.ai",
            displayName: data.session.user.user_metadata?.display_name || data.session.user.email?.split("@")[0] || "Learner",
            isGuest: false,
            createdAt: data.session.user.created_at,
            lastLoginAt: data.session.user.last_sign_in_at || new Date().toISOString(),
          };
          const session: AuthSession = {
            user,
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
            expiresAt: data.session.expires_at,
          };
          saveStoredSession(session);
          return session;
        }
      } catch (e) {
        console.warn("Supabase getSession failed, falling back to guest/local session:", e);
      }
    }

    // 3. Fallback to default guest session
    const guestUser = createGuestUser();
    const guestSession: AuthSession = { user: guestUser };
    saveStoredSession(guestSession);
    return guestSession;
  },

  async signUp(credentials: SignUpCredentials): Promise<{ user: AuthUser | null; error: AuthError | null }> {
    const { email, password, displayName } = credentials;
    const normalizedEmail = email?.trim().toLowerCase();

    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      return { user: null, error: { message: "Please provide a valid email address." } };
    }

    if (!password || password.length < 6) {
      return { user: null, error: { message: "Password must be at least 6 characters." } };
    }

    if (isConfigured) {
      try {
        const { data, error } = await supabaseAuth.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: { display_name: displayName || normalizedEmail.split("@")[0] },
          },
        });

        if (error) {
          return { user: null, error: { message: error.message, code: error.code } };
        }

        if (data.user) {
          const newUser: AuthUser = {
            id: ensureUuid(data.user.id),
            email: data.user.email || normalizedEmail,
            displayName: displayName || data.user.user_metadata?.display_name || normalizedEmail.split("@")[0],
            isGuest: false,
            createdAt: data.user.created_at || new Date().toISOString(),
            lastLoginAt: new Date().toISOString(),
          };
          const newSession: AuthSession = {
            user: newUser,
            accessToken: data.session?.access_token,
            refreshToken: data.session?.refresh_token,
            expiresAt: data.session?.expires_at,
          };
          saveStoredSession(newSession);
          return { user: newUser, error: null };
        }
      } catch (err: any) {
        console.warn("Supabase signUp network failure, registering local profile:", err);
      }
    }

    // Local account registration fallback (deterministic UUID based on email for offline continuity)
    const localUser: AuthUser = {
      id: toDeterministicUuid(`local_${normalizedEmail}`),
      email: normalizedEmail,
      displayName: displayName || normalizedEmail.split("@")[0] || "German Scholar",
      isGuest: false,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    };
    const localSession: AuthSession = { user: localUser };
    saveStoredSession(localSession);
    return { user: localUser, error: null };
  },

  async signIn(credentials: LoginCredentials): Promise<{ user: AuthUser | null; error: AuthError | null }> {
    const { email, password } = credentials;
    const normalizedEmail = email?.trim().toLowerCase();

    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      return { user: null, error: { message: "Please enter a valid email address." } };
    }

    if (!password) {
      return { user: null, error: { message: "Please enter your password." } };
    }

    if (isConfigured) {
      try {
        const { data, error } = await supabaseAuth.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (error) {
          return { user: null, error: { message: error.message, code: error.code } };
        }

        if (data.user) {
          const authUser: AuthUser = {
            id: ensureUuid(data.user.id),
            email: data.user.email || normalizedEmail,
            displayName: data.user.user_metadata?.display_name || normalizedEmail.split("@")[0],
            isGuest: false,
            createdAt: data.user.created_at,
            lastLoginAt: new Date().toISOString(),
          };
          const newSession: AuthSession = {
            user: authUser,
            accessToken: data.session?.access_token,
            refreshToken: data.session?.refresh_token,
            expiresAt: data.session?.expires_at,
          };
          saveStoredSession(newSession);
          return { user: authUser, error: null };
        }
      } catch (err: any) {
        console.warn("Supabase signIn network failed, using local auth fallback:", err);
      }
    }

    // Local sign-in fallback (deterministic UUID based on email for offline continuity)
    const localUser: AuthUser = {
      id: toDeterministicUuid(`local_${normalizedEmail}`),
      email: normalizedEmail,
      displayName: normalizedEmail.split("@")[0],
      isGuest: false,
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    };
    const localSession: AuthSession = { user: localUser };
    saveStoredSession(localSession);
    return { user: localUser, error: null };
  },

  async signOut(): Promise<void> {
    if (isConfigured) {
      try {
        await supabaseAuth.auth.signOut();
      } catch (err) {
        console.warn("Supabase signOut error:", err);
      }
    }
    // Switch to clean guest session
    const guestUser = createGuestUser();
    saveStoredSession({ user: guestUser });
  },

  onAuthStateChange(callback: AuthListener): () => void {
    listeners.add(callback);
    return () => {
      listeners.delete(callback);
    };
  },
};
