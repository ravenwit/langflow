import { NextResponse } from "next/server";
import { getUserProfile, createUserProfile, updateUserProfile } from "@/lib/profile/repository";
import { ensureUuid } from "@/lib/utils/uuid";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawUserId = searchParams.get("user_id");

    if (!rawUserId) {
      return NextResponse.json({ error: "Missing user_id parameter" }, { status: 400 });
    }

    const userId = ensureUuid(rawUserId);
    const profile = await getUserProfile(userId);

    if (!profile) {
      return NextResponse.json({ profile: null, found: false });
    }

    return NextResponse.json({ profile, found: true });
  } catch (error: any) {
    console.warn("GET /api/profile failed:", error);
    return NextResponse.json({ profile: null, error: error?.message || "Failed to retrieve profile" }, { status: 200 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { user_id, profile } = body;

    if (!user_id || !profile) {
      return NextResponse.json({ error: "Missing user_id or profile data" }, { status: 400 });
    }

    const normalizedUserId = ensureUuid(user_id);
    const payload = {
      ...profile,
      user_id: normalizedUserId,
      updated_at: new Date().toISOString(),
    };

    try {
      const existing = await getUserProfile(normalizedUserId);
      if (existing) {
        await updateUserProfile(normalizedUserId, payload);
      } else {
        await createUserProfile(payload);
      }
      return NextResponse.json({ success: true, profile: payload });
    } catch (dbErr: any) {
      // Return 200 with success: false and warning so offline client continues gracefully
      console.warn("Supabase database sync failed, using offline client storage:", dbErr);
      return NextResponse.json({ success: false, warning: dbErr?.message || "Database offline", profile: payload });
    }
  } catch (error: any) {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
}
