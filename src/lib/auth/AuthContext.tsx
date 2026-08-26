"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { authClient, createGuestUser, getStoredSession } from "./authClient";
import type { AuthUser, AuthSession, LoginCredentials, SignUpCredentials, AuthError } from "./types";
import { migrateGuestDataToUser } from "@/lib/storage/userStorage";

interface AuthContextType {
  user: AuthUser;
  session: AuthSession | null;
  isLoading: boolean;
  isGuest: boolean;
  signIn: (credentials: LoginCredentials) => Promise<{ success: boolean; error?: string }>;
  signUp: (credentials: SignUpCredentials) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  continueAsGuest: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [user, setUser] = useState<AuthUser>(() => createGuestUser());
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;

    // Restore stored session on client mount
    const stored = getStoredSession();
    if (stored && isMounted) {
      setSession(stored);
      setUser(stored.user);
    }

    async function initAuth() {
      try {
        const currentSession = await authClient.getCurrentSession();
        if (isMounted && currentSession) {
          setSession(currentSession);
          setUser(currentSession.user);
        }
      } catch (err) {
        console.error("Auth init error:", err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    initAuth();

    const unsubscribe = authClient.onAuthStateChange((newSession) => {
      if (isMounted) {
        if (newSession) {
          setSession(newSession);
          setUser(newSession.user);
        } else {
          const guest = createGuestUser();
          setSession({ user: guest });
          setUser(guest);
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const handleSignIn = async (credentials: LoginCredentials) => {
    setIsLoading(true);
    const guestId = user.isGuest ? user.id : null;
    const { user: newUser, error } = await authClient.signIn(credentials);
    setIsLoading(false);

    if (error || !newUser) {
      return { success: false, error: error?.message || "Sign in failed" };
    }

    // Migrate any guest progress into this authenticated user
    if (guestId && guestId !== newUser.id) {
      migrateGuestDataToUser(guestId, newUser.id);
    }

    return { success: true };
  };

  const handleSignUp = async (credentials: SignUpCredentials) => {
    setIsLoading(true);
    const guestId = user.isGuest ? user.id : null;
    const { user: newUser, error } = await authClient.signUp(credentials);
    setIsLoading(false);

    if (error || !newUser) {
      return { success: false, error: error?.message || "Sign up failed" };
    }

    // Migrate any guest progress into this newly created user
    if (guestId && guestId !== newUser.id) {
      migrateGuestDataToUser(guestId, newUser.id);
    }

    return { success: true };
  };

  const handleSignOut = async () => {
    setIsLoading(true);
    await authClient.signOut();
    setIsLoading(false);
  };

  const handleContinueAsGuest = () => {
    const guest = createGuestUser();
    authClient.signOut();
    setUser(guest);
    setSession({ user: guest });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        isGuest: user.isGuest,
        signIn: handleSignIn,
        signUp: handleSignUp,
        signOut: handleSignOut,
        continueAsGuest: handleContinueAsGuest,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
