import { NextResponse } from "next/server";
import { LLMClient, LLMConfig } from "@/lib/scenario/llmClient";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { llm_config?: LLMConfig };
    const config: LLMConfig = body?.llm_config || {
      provider: (process.env.LLM_PROVIDER as "gemini" | "deepseek") || "gemini",
      apiKey: process.env.GEMINI_API_KEY || process.env.DEEPSEEK_API_KEY || "",
      model: process.env.GEMINI_MODEL || "gemini-3.6-flash",
    };

    if (!config.apiKey) {
      return NextResponse.json({ ok: false, message: "No API key configured", latencyMs: 0 }, { status: 400 });
    }

    const client = new LLMClient(config);
    const result = await client.testConnection();

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("LLM health check failed:", error);
    return NextResponse.json({ ok: false, message: error?.message || String(error), latencyMs: 0 }, { status: 500 });
  }
}
