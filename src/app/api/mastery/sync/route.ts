import { NextResponse } from "next/server";
import {
  updateVocabularyItem,
  insertVocabularyItem,
  updateGrammarConcept,
  updateSession,
} from "@/lib/mastery/repository";
import { MasteryMutation, SyncReport } from "@/lib/mastery/offlineCache";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const mutations: MasteryMutation[] = Array.isArray(body?.mutations) ? body.mutations : [];
    const userId = body?.user_id;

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
        switch (mutation.mutation_type) {
          case "VOCABULARY_UPDATE": {
            const payload = mutation.payload as { id: string; updates: any };
            const targetId = payload?.id || mutation.entity_id;
            if (!targetId) throw new Error("Missing vocabulary item ID");
            await updateVocabularyItem(targetId, payload.updates || {});
            break;
          }
          case "VOCABULARY_INSERT": {
            const payload = mutation.payload as any;
            await insertVocabularyItem({
              ...payload,
              user_id: mutation.user_id || userId,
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
            await updateSession(payload);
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
