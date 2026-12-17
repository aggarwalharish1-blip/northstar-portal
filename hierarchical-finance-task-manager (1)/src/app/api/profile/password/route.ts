import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  getSessionFromRequest,
  logActivity,
  noStoreJson,
  unauthorizedResponse,
} from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { changePasswordSchema, firstZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  if (auth.user.isDemo) {
    return noStoreJson(
      {
        error:
          "Password changes are locked on the shared demo account so everyone can use instant demo access. Create a free personal account to manage your own password.",
      },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return noStoreJson({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, auth.user.id))
      .limit(1);

    if (!user || !verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
      return noStoreJson({ error: "Current password is incorrect." }, { status: 400 });
    }

    const nextHash = hashPassword(parsed.data.newPassword);
    await db
      .update(users)
      .set({ passwordHash: nextHash, updatedAt: new Date() })
      .where(eq(users.id, auth.user.id));

    await logActivity(auth.user.id, "auth.password_changed", "Updated account password");
    return noStoreJson({ ok: true });
  } catch (err) {
    console.error("Change password error:", err);
    return noStoreJson({ error: "Failed to change password." }, { status: 500 });
  }
}
