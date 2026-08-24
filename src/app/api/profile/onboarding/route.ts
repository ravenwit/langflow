import { NextResponse } from "next/server";
import { runOnboardingIntake } from "@/lib/profile/onboarding";
import { createUserProfile } from "@/lib/profile/repository";
import { ensureUuid } from "@/lib/utils/uuid";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { user_id, raw_interests, daily_contexts, calibration_latencies_ms, microphone_consent, native_language } = body;

    const hasRawInterests = Array.isArray(raw_interests) || typeof raw_interests === "string";

    if (!user_id || !hasRawInterests || !Array.isArray(daily_contexts) || !Array.isArray(calibration_latencies_ms)) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const resolvedUserId = ensureUuid(user_id);

    const result = runOnboardingIntake({
      user_id: resolvedUserId,
      raw_interests,
      daily_contexts,
      calibration_latencies_ms,
      microphone_consent: Boolean(microphone_consent),
      native_language,
    });

    const profile = await createUserProfile(result.profile);
    return NextResponse.json({ profile }, { status: 201 });
  } catch (error: any) {
    console.error("Onboarding profile intake failed:", error);
    return NextResponse.json({ error: error?.message || "Invalid request" }, { status: 400 });
  }
}