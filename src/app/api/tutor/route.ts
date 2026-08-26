import { NextRequest, NextResponse } from "next/server";
import { askTutorAsync, TutorChatMessage } from "@/lib/tutor/tutorClient";
import { LLMConfig, getDefaultEnvLLMConfig } from "@/lib/scenario/llmClient";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const query = body?.query || body?.message || "";
    const history: TutorChatMessage[] = Array.isArray(body?.history) ? body.history : [];
    const defaultEnv = getDefaultEnvLLMConfig();
    const passedConfig: LLMConfig | undefined = body?.llmConfig || body?.llm_config;
    const llmConfig: LLMConfig | undefined = passedConfig?.apiKey
      ? passedConfig
      : defaultEnv.apiKey
        ? defaultEnv
        : undefined;

    if (!query || typeof query !== "string") {
      return NextResponse.json(
        { success: false, error: "Missing or invalid 'query' parameter." },
        { status: 400 }
      );
    }

    const response = await askTutorAsync(query, history, llmConfig);

    return NextResponse.json({
      success: true,
      data: response,
    });
  } catch (err: any) {
    console.error("Error in POST /api/tutor:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Internal server error in AI Tutor." },
      { status: 500 }
    );
  }
}
