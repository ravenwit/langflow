import { NextResponse } from "next/server";
import { buildFeedback, buildFeedbackAsync, deliverFeedback } from "@/lib/feedback/builder";
import { FeedbackRequest, FeedbackResponse } from "@/lib/feedback/types";
import { LLMConfig } from "@/lib/scenario/llmClient";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as FeedbackRequest & { llm_config?: LLMConfig };

    const { action, performance } = body;

    if (!action || !performance) {
      return NextResponse.json({ error: "action and performance are required" }, { status: 400 });
    }

    if (action === "BUILD" || action === "DELIVER") {
      const llmConfig = body.llm_config || (process.env.GEMINI_API_KEY ? { provider: "gemini" as const, apiKey: process.env.GEMINI_API_KEY } : undefined);
      const feedback = await buildFeedbackAsync(performance, body.turn_text_de, llmConfig);
      const result = deliverFeedback(feedback);

      const response: FeedbackResponse = {
        feedback,
        delivered: result.delivered,
      };

      return NextResponse.json(response);
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    console.error("Feedback operation failed:", error);
    return NextResponse.json({ error: "Feedback operation failed" }, { status: 500 });
  }
}