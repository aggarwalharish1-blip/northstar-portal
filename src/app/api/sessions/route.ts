import { and, desc, eq, gt, ne } from "drizzle-orm";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import {
  describeUserAgent,
  getSessionFromRequest,
  logActivity,
  noStoreJson,
  unauthorizedResponse,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  try {
    const now = new Date();
    const rows = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.userId, auth.user.id), gt(sessions.expiresAt, now)))
      .orderBy(desc(sessions.lastActiveAt));

    return noStoreJson({
      currentSessionId: auth.session.id,
      transport: auth.transport,
      sessions: rows.map((row) => ({
        id: row.id,
        authMethod: row.authMethod,
        userAgent: row.userAgent,
        deviceLabel: describeUserAgent(row.userAgent),
        ipAddress: row.ipAddress,
        lastActiveAt: row.lastActiveAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
        createdAt: row.createdAt.toISOString(),
        isCurrent: row.id === auth.session.id,
      })),
    });
  } catch (err) {
    console.error("List sessions error:", err);
    return noStoreJson({ error: "Failed to load active sessions." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  try {
    const deleted = await db
      .delete(sessions)
      .where(and(eq(sessions.userId, auth.user.id), ne(sessions.id, auth.session.id)))
      .returning({ id: sessions.id });

    if (deleted.length > 0) {
      await logActivity(
        auth.user.id,
        "session.revoked",
        `Signed out ${deleted.length} other active ${deleted.length === 1 ? "session" : "sessions"}`
      );
    }

    return noStoreJson({ ok: true, revokedCount: deleted.length });
  } catch (err) {
    console.error("Revoke other sessions error:", err);
    return noStoreJson({ error: "Failed to revoke other sessions." }, { status: 500 });
  }
}
