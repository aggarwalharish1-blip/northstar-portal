import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  attachSessionCookie,
  createDbSession,
  logActivity,
  normalizeEmail,
  noStoreJson,
  sanitizeSession,
  sanitizeUser,
} from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { DEMO_EMAIL, ensureDemoUser } from "@/lib/seed-user";
import { firstZodError, loginSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return noStoreJson({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const email = normalizeEmail(parsed.data.email);
  const { password } = parsed.data;

  try {
    let [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (!user && email === DEMO_EMAIL) {
      user = await ensureDemoUser();
    }

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return noStoreJson(
        { error: "Invalid email or password. Double-check your credentials and try again." },
        { status: 401 }
      );
    }

    const { token, maxAge, sessionRow } = await createDbSession({
      userId: user.id,
      isDemo: user.isDemo,
      authMethod: "password",
      req,
    });

    await logActivity(
      user.id,
      "auth.login",
      `Signed in with email and password (${email})`
    );

    const res = NextResponse.json({
      user: sanitizeUser(user),
      session: sanitizeSession(sessionRow, "cookie"),
      fallbackToken: token,
    });

    attachSessionCookie(res, req, token, maxAge);
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return noStoreJson(
      { error: "Unable to complete sign in right now. Please try again." },
      { status: 500 }
    );
  }
}
