import { NextResponse } from "next/server";
import { fetchAvailableModels, LLMProviderType, getDefaultEnvLLMConfig } from "@/lib/scenario/llmClient";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      provider?: LLMProviderType;
      llm_provider?: LLMProviderType;
      apiKey?: string;
      api_key?: string;
      llm_api_key?: string;
    };

    const envConfig = getDefaultEnvLLMConfig();
    const provider = body.provider || body.llm_provider || envConfig.provider || "mistral";
    const apiKey = body.apiKey || body.api_key || body.llm_api_key || undefined;

    const result = await fetchAvailableModels(provider, apiKey);

    return NextResponse.json({
      ok: true,
      provider,
      models: result.models,
      source: result.source,
      error: result.error,
    });
  } catch (error: any) {
    console.error("Failed to fetch available models:", error);
    return NextResponse.json(
      { ok: false, error: error?.message || String(error), models: [] },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const providerParam = searchParams.get("provider") as LLMProviderType | null;
    const apiKeyParam = searchParams.get("apiKey") || undefined;

    const envConfig = getDefaultEnvLLMConfig();
    const provider = providerParam || envConfig.provider || "mistral";

    const result = await fetchAvailableModels(provider, apiKeyParam);

    return NextResponse.json({
      ok: true,
      provider,
      models: result.models,
      source: result.source,
      error: result.error,
    });
  } catch (error: any) {
    console.error("Failed to fetch available models via GET:", error);
    return NextResponse.json(
      { ok: false, error: error?.message || String(error), models: [] },
      { status: 500 }
    );
  }
}
