import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import {
  clearSessionCookie,
  getSessionFromRequest,
  logActivity,
  noStoreJson,
  unauthorizedResponse,
} from "@/lib/auth";
import { uuidParamSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(req: Request, context: RouteContext) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return noStoreJson({ error: "Invalid session ID." }, { status: 400 });
  }

  try {
    const [deleted] = await db
      .delete(sessions)
      .where(and(eq(sessions.id, id), eq(sessions.userId, auth.user.id)))
      .returning();

    if (!deleted) {
      return noStoreJson({ error: "Session not found." }, { status: 404 });
    }

    const revokedCurrent = deleted.id === auth.session.id;
    await logActivity(
      auth.user.id,
      "session.revoked",
      revokedCurrent ? "Signed out of current session" : "Revoked a workspace session"
    );

    const res = NextResponse.json({ ok: true, id: deleted.id, revokedCurrent });
    if (revokedCurrent) {
      clearSessionCookie(res, req);
    } else {
      res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    }
    return res;
  } catch (err) {
    console.error("Revoke session error:", err);
    return noStoreJson({ error: "Failed to revoke session." }, { status: 500 });
  }
}
