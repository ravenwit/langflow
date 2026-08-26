import { NextResponse } from "next/server";
import {
  updateVocabularyItem,
  insertVocabularyItem,
  updateGrammarConcept,
  updateSession,
} from "@/lib/mastery/repository";
import { MasteryMutation, SyncReport } from "@/lib/mastery/offlineCache";
import { supabaseAuth } from "@/lib/auth/authClient";
import { ensureUuid } from "@/lib/utils/uuid";

const isConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
  !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("placeholder")
);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const mutations: MasteryMutation[] = Array.isArray(body?.mutations) ? body.mutations : [];
    const requestedUserId = body?.user_id;

    // Optional Bearer token verification
    const authHeader = request.headers.get("Authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.substring(7).trim() : null;
    let verifiedUserId: string | null = requestedUserId ? ensureUuid(requestedUserId) : null;

    if (token && isConfigured) {
      try {
        const { data, error } = await supabaseAuth.auth.getUser(token);
        if (!error && data?.user) {
          verifiedUserId = data.user.id;
        }
      } catch {
        // Fallback gracefully on network error
      }
    }

    if (!mutations.length) {
      return NextResponse.json({
        total_processed: 0,
        synced_count: 0,
        failed_count: 0,
        remaining_pending: 0,
        errors: [],
        timestamp: new Date().toISOString(),
        data_preserved: true,
      } as SyncReport);
    }

    let syncedCount = 0;
    let failedCount = 0;
    const errors: Array<{ mutation_id: string; error: string }> = [];

    for (const mutation of mutations) {
      try {
        // Multi-tenant check: ensure mutation user_id matches verified tenant if specified
        if (verifiedUserId && mutation.user_id && ensureUuid(mutation.user_id) !== verifiedUserId) {
          throw new Error(`Forbidden: mutation user_id ${mutation.user_id} does not match caller ${verifiedUserId}`);
        }

        const effectiveUserId = verifiedUserId || ensureUuid(mutation.user_id);

        switch (mutation.mutation_type) {
          case "VOCABULARY_UPDATE": {
            const payload = mutation.payload as { id: string; updates: any };
            const targetId = payload?.id || mutation.entity_id;
            if (!targetId) throw new Error("Missing vocabulary item ID");
            await updateVocabularyItem(targetId, {
              ...(payload.updates || {}),
              user_id: effectiveUserId,
            });
            break;
          }
          case "VOCABULARY_INSERT": {
            const payload = mutation.payload as any;
            await insertVocabularyItem({
              ...payload,
              user_id: effectiveUserId,
            });
            break;
          }
          case "GRAMMAR_UPDATE": {
            const payload = mutation.payload as { concept_id: string; updates: any };
            const conceptId = payload?.concept_id || mutation.entity_id;
            if (!conceptId) throw new Error("Missing grammar concept ID");
            await updateGrammarConcept(conceptId, payload.updates || {});
            break;
          }
          case "SESSION_UPDATE": {
            const payload = mutation.payload as any;
            if (!payload?.session_id) throw new Error("Missing session ID");
            await updateSession({
              ...payload,
              user_id: effectiveUserId,
            });
            break;
          }
          default:
            console.warn(`Unrecognized sync mutation type: ${mutation.mutation_type}`);
        }
        syncedCount++;
      } catch (err: unknown) {
        failedCount++;
        const msg = err instanceof Error ? err.message : String(err);
        errors.push({ mutation_id: mutation.id, error: msg });
      }
    }

    const report: SyncReport = {
      total_processed: mutations.length,
      synced_count: syncedCount,
      failed_count: failedCount,
      remaining_pending: failedCount,
      errors,
      timestamp: new Date().toISOString(),
      data_preserved: true,
    };

    return NextResponse.json(report);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Sync request failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
