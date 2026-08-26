import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey || url.includes("placeholder")) {
    return NextResponse.json({
      ok: false,
      configured: false,
      message: "Supabase URL or Anon key is not configured.",
    }, { status: 400 });
  }

  const start = Date.now();
  try {
    const supabase = createClient(url, anonKey, {
      auth: { persistSession: false },
    });

    // Test simple table ping
    const { error } = await supabase.from("user_profiles").select("count", { count: "exact", head: true });
    const latencyMs = Date.now() - start;

    if (error) {
      return NextResponse.json({
        ok: true, // Connected to Supabase, but schema table query returned info
        configured: true,
        latencyMs,
        tableStatus: error.message,
        message: `Connected to Supabase project (${url}) in ${latencyMs}ms. Table response: ${error.message}`,
      });
    }

    return NextResponse.json({
      ok: true,
      configured: true,
      latencyMs,
      message: `Successfully connected to Supabase database (${url}) in ${latencyMs}ms.`,
    });
  } catch (err: any) {
    return NextResponse.json({
      ok: false,
      configured: true,
      latencyMs: Date.now() - start,
      message: `Failed to connect to Supabase: ${err?.message || String(err)}`,
    }, { status: 500 });
  }
}
