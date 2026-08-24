import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

const TABLES = [
  "vocabulary_items",
  "grammar_concepts",
  "user_profiles",
  "session_states",
  "session_summaries",
  "scenarios",
  "turn_deliveries",
  "kinesthetic_task_logs",
  "oral_performances",
  "cognitive_load_logs",
  "progression_logs",
  "feedback_logs",
];

export async function GET() {
  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes("placeholder")) {
    return NextResponse.json(
      {
        status: "error",
        message: "Supabase environment variables NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY are not configured.",
        configured_url: supabaseUrl || "NOT_SET",
      },
      { status: 500 }
    );
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);
  const results: Record<string, { ok: boolean; error?: string }> = {};
  let failureCount = 0;

  for (const table of TABLES) {
    try {
      const { error } = await supabase.from(table).select("count", { count: "exact", head: true });
      if (error) {
        failureCount++;
        results[table] = { ok: false, error: error.message };
      } else {
        results[table] = { ok: true };
      }
    } catch (err: any) {
      failureCount++;
      results[table] = { ok: false, error: err?.message || String(err) };
    }
  }

  if (failureCount > 0) {
    return NextResponse.json(
      {
        status: "error",
        tables_tested: TABLES.length,
        failed_count: failureCount,
        results,
        migration_instruction: "Please execute supabase/consolidated_migrations.sql in your Supabase SQL Editor.",
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    status: "ok",
    tables_tested: TABLES.length,
    message: "All 12 Supabase tables are present and accessible.",
    results,
  });
}
