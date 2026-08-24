import { createClient } from "@supabase/supabase-js";
import { VocabularyItem, GrammarConcept, UserProfile, SessionState, CefrLevel } from "./types";
import { ensureUuid } from "@/lib/utils/uuid";

if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = class {} as any;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-key";
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false },
});

export async function getVocabularyItems(userId: string): Promise<VocabularyItem[]> {
  const normalizedUserId = ensureUuid(userId);
  const { data, error } = await supabase
    .from("vocabulary_items")
    .select("*")
    .eq("user_id", normalizedUserId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Failed to fetch vocabulary items:", error);
    return [];
  }
  return (data ?? []) as VocabularyItem[];
}

export async function getGrammarConcepts(): Promise<GrammarConcept[]> {
  const { data, error } = await supabase
    .from("grammar_concepts")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Failed to fetch grammar concepts:", error);
    return [];
  }
  return (data ?? []) as GrammarConcept[];
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const normalizedUserId = ensureUuid(userId);
  const { data, error } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("user_id", normalizedUserId)
    .single();

  if (error || !data) {
    console.error("Failed to fetch user profile:", error);
    return null;
  }
  return data as UserProfile;
}

export async function getActiveSession(userId: string): Promise<SessionState | null> {
  const normalizedUserId = ensureUuid(userId);
  const { data, error } = await supabase
    .from("session_states")
    .select("*")
    .eq("user_id", normalizedUserId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return null;
  }
  return data as SessionState;
}

export async function createSession(userId: string): Promise<SessionState> {
  const normalizedUserId = ensureUuid(userId);
  const { data, error } = await supabase
    .from("session_states")
    .insert({ user_id: normalizedUserId })
    .select()
    .single();

  if (error || !data) {
    throw new Error(`Failed to create session: ${error?.message}`);
  }
  return data as SessionState;
}

export async function updateSession(session: Partial<SessionState> & { session_id: string }): Promise<void> {
  const normalizedSessionId = ensureUuid(session.session_id);
  const normalizedSession = {
    ...session,
    session_id: normalizedSessionId,
    ...(session.user_id ? { user_id: ensureUuid(session.user_id) } : {}),
  };

  const { error } = await supabase
    .from("session_states")
    .update(normalizedSession)
    .eq("session_id", normalizedSessionId);

  if (error) {
    throw new Error(`Failed to update session: ${error.message}`);
  }
}

export async function insertVocabularyItem(item: Omit<VocabularyItem, "id" | "created_at" | "updated_at"> & { id?: string }): Promise<VocabularyItem> {
  const normalizedItem = {
    ...item,
    ...(item.id ? { id: ensureUuid(item.id) } : {}),
    ...(item.user_id ? { user_id: ensureUuid(item.user_id) } : {}),
  };

  const { data, error } = await supabase
    .from("vocabulary_items")
    .insert(normalizedItem as any)
    .select()
    .single();

  if (error || !data) {
    throw new Error(`Failed to insert vocabulary item: ${error?.message}`);
  }
  return data as VocabularyItem;
}

export async function updateVocabularyItem(id: string, updates: Partial<VocabularyItem>): Promise<void> {
  const normalizedId = ensureUuid(id);
  const normalizedUpdates = {
    ...updates,
    ...(updates.user_id ? { user_id: ensureUuid(updates.user_id) } : {}),
  };

  const { error } = await supabase
    .from("vocabulary_items")
    .update(normalizedUpdates as any)
    .eq("id", normalizedId);

  if (error) {
    throw new Error(`Failed to update vocabulary item: ${error.message}`);
  }
}

export async function insertGrammarConcept(concept: Omit<GrammarConcept, "concept_id" | "created_at" | "updated_at"> & { concept_id?: string }): Promise<GrammarConcept> {
  const normalizedConcept = {
    ...concept,
    ...(concept.concept_id ? { concept_id: ensureUuid(concept.concept_id) } : {}),
  };

  const { data, error } = await supabase
    .from("grammar_concepts")
    .insert(normalizedConcept as any)
    .select()
    .single();

  if (error || !data) {
    throw new Error(`Failed to insert grammar concept: ${error?.message}`);
  }
  return data as GrammarConcept;
}

export async function updateGrammarConcept(conceptId: string, updates: Partial<GrammarConcept>): Promise<void> {
  const normalizedConceptId = ensureUuid(conceptId);
  const { error } = await supabase
    .from("grammar_concepts")
    .update(updates as any)
    .eq("concept_id", normalizedConceptId);

  if (error) {
    throw new Error(`Failed to update grammar concept: ${error.message}`);
  }
}