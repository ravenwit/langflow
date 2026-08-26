import { NextResponse } from "next/server";
import { getUserProfile, createUserProfile, updateUserProfile } from "@/lib/profile/repository";
import { ensureUuid } from "@/lib/utils/uuid";
import { supabaseAuth } from "@/lib/auth/authClient";

const isConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
  !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("placeholder")
);

async function verifyCaller(request: Request, targetUserId: string): Promise<{ authorized: boolean; errorResponse?: NextResponse }> {
  const authHeader = request.headers.get("Authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.substring(7).trim() : null;

  if (token && isConfigured) {
    try {
      const { data, error } = await supabaseAuth.auth.getUser(token);
      if (error || !data?.user) {
        return {
          authorized: false,
          errorResponse: NextResponse.json({ error: "Unauthorized: Invalid or expired authentication token" }, { status: 401 }),
        };
      }
      if (data.user.id !== targetUserId) {
        return {
          authorized: false,
          errorResponse: NextResponse.json({ error: "Forbidden: Cross-tenant access denied" }, { status: 403 }),
        };
      }
    } catch {
      // Continue gracefully if network error
    }
  }
  return { authorized: true };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawUserId = searchParams.get("user_id");

    if (!rawUserId) {
      return NextResponse.json({ error: "Missing user_id parameter" }, { status: 400 });
    }

    const userId = ensureUuid(rawUserId);
    const authCheck = await verifyCaller(request, userId);
    if (!authCheck.authorized && authCheck.errorResponse) {
      return authCheck.errorResponse;
    }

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
    const authCheck = await verifyCaller(request, normalizedUserId);
    if (!authCheck.authorized && authCheck.errorResponse) {
      return authCheck.errorResponse;
    }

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
