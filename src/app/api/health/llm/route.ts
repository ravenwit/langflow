import { NextResponse } from "next/server";
import { LLMClient, LLMConfig, getDefaultEnvLLMConfig } from "@/lib/scenario/llmClient";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { llm_config?: LLMConfig; llmConfig?: LLMConfig };
    const envConfig = getDefaultEnvLLMConfig();
    const config: LLMConfig = body?.llm_config || body?.llmConfig || envConfig;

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
