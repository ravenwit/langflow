import { NextRequest, NextResponse } from "next/server";
import {
  processSandboxTurnAsync,
  PRECONFIGURED_SANDBOX_SCENARIOS,
  SandboxScenarioPreset,
} from "@/lib/sandbox/sandboxEngine";
import { LLMConfig, getDefaultEnvLLMConfig } from "@/lib/scenario/llmClient";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const presetId = body?.presetId;
    const customPreset: SandboxScenarioPreset | undefined = body?.customPreset;
    const utterance = body?.utterance || "";
    const history = Array.isArray(body?.history) ? body.history : [];
    const defaultEnv = getDefaultEnvLLMConfig();
    const passedConfig: LLMConfig | undefined = body?.llmConfig || body?.llm_config;
    const llmConfig: LLMConfig | undefined = passedConfig?.apiKey
      ? passedConfig
      : defaultEnv.apiKey
        ? defaultEnv
        : undefined;

    let selectedPreset = customPreset;
    if (!selectedPreset && presetId) {
      selectedPreset = PRECONFIGURED_SANDBOX_SCENARIOS.find((p) => p.id === presetId);
    }

    if (!selectedPreset) {
      selectedPreset = PRECONFIGURED_SANDBOX_SCENARIOS[0];
    }

    if (!utterance || typeof utterance !== "string") {
      return NextResponse.json(
        { success: false, error: "Missing or invalid 'utterance' parameter." },
        { status: 400 }
      );
    }

    const result = await processSandboxTurnAsync(selectedPreset, utterance, history, llmConfig);

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error("Error in POST /api/sandbox:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Internal server error in Sandbox." },
      { status: 500 }
    );
  }
}
