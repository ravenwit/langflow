import { createClient } from "@supabase/supabase-js";
import { UserProfile, SessionSummary } from "@/lib/mastery/types";
import { ensureUuid } from "@/lib/utils/uuid";

if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = class {} as any;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-key";
const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false },
});

export async function createUserProfile(profile: Omit<UserProfile, "created_at" | "updated_at">): Promise<UserProfile> {
  const normalizedProfile = {
    ...profile,
    user_id: ensureUuid(profile.user_id),
  };

  const { data, error } = await supabase
    .from("user_profiles")
    .upsert(normalizedProfile as any, { onConflict: "user_id" })
    .select()
    .single();

  if (error || !data) {
    throw new Error(`Supabase user profile creation failed: ${error?.message || "No data returned from database"}`);
  }
  return data as UserProfile;
}

export async function updateUserProfile(userId: string, updates: Partial<UserProfile>): Promise<void> {
  const normalizedUserId = ensureUuid(userId);
  const normalizedUpdates = updates.user_id ? { ...updates, user_id: ensureUuid(updates.user_id) } : updates;

  const { error } = await supabase
    .from("user_profiles")
    .update(normalizedUpdates as any)
    .eq("user_id", normalizedUserId);

  if (error) {
    throw new Error(`Failed to update user profile: ${error.message}`);
  }
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const normalizedUserId = ensureUuid(userId);

  const { data, error } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("user_id", normalizedUserId)
    .single();

  if (error || !data) {
    return null;
  }
  return data as UserProfile;
}

export async function getSessionSummaries(userId: string): Promise<SessionSummary[]> {
  const normalizedUserId = ensureUuid(userId);

  const { data, error } = await supabase
    .from("session_summaries")
    .select("*")
    .eq("user_id", normalizedUserId)
    .order("start_time", { ascending: true });

  if (error || !data) {
    return [];
  }
  return data as SessionSummary[];
}

