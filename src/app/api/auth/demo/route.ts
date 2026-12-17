import { NextResponse } from "next/server";
import {
  attachSessionCookie,
  createDbSession,
  logActivity,
  noStoreJson,
  sanitizeSession,
  sanitizeUser,
} from "@/lib/auth";
import { ensureDemoUser } from "@/lib/seed-user";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const demoUser = await ensureDemoUser();

    const { token, maxAge, sessionRow } = await createDbSession({
      userId: demoUser.id,
      isDemo: true,
      authMethod: "demo",
      req,
    });

    await logActivity(demoUser.id, "auth.demo", "Started an instant demo access session");

    const res = NextResponse.json({
      user: sanitizeUser(demoUser),
      session: sanitizeSession(sessionRow, "cookie"),
      fallbackToken: token,
    });

    attachSessionCookie(res, req, token, maxAge);
    return res;
  } catch (err) {
    console.error("Demo access error:", err);
    return noStoreJson(
      { error: "Unable to start demo access right now. Please try again." },
      { status: 500 }
    );
  }
}
