import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  attachSessionCookie,
  createDbSession,
  normalizeEmail,
  noStoreJson,
  sanitizeSession,
  sanitizeUser,
} from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { seedNewUserStarterData } from "@/lib/seed-user";
import { firstZodError, registerSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

function isPgUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { code?: string; cause?: { code?: string } };
  return record.code === "23505" || record.cause?.code === "23505";
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return noStoreJson({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const email = normalizeEmail(parsed.data.email);
  const fullName = parsed.data.fullName.trim();
  const firstName = fullName.split(/\s+/)[0] || "My";
  const workspaceName = parsed.data.workspaceName?.trim() || `${firstName}'s Workspace`;

  try {
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing.length > 0) {
      return noStoreJson(
        { error: "An account with this email already exists. Try signing in instead." },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(parsed.data.password);

    const [created] = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        fullName,
        workspaceName,
        jobTitle: "Workspace Owner",
        isDemo: false,
      })
      .returning();

    await seedNewUserStarterData(created.id, workspaceName);

    const { token, maxAge, sessionRow } = await createDbSession({
      userId: created.id,
      isDemo: false,
      authMethod: "signup",
      req,
    });

    const res = NextResponse.json(
      {
        user: sanitizeUser(created),
        session: sanitizeSession(sessionRow, "cookie"),
        fallbackToken: token,
      },
      { status: 201 }
    );

    attachSessionCookie(res, req, token, maxAge);
    return res;
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return noStoreJson(
        { error: "An account with this email already exists. Try signing in instead." },
        { status: 409 }
      );
    }
    console.error("Register error:", err);
    return noStoreJson(
      { error: "Unable to create your account right now. Please try again." },
      { status: 500 }
    );
  }
}
