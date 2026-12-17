import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  getSessionFromRequest,
  logActivity,
  noStoreJson,
  sanitizeUser,
  unauthorizedResponse,
} from "@/lib/auth";
import { firstZodError, updateProfileSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return noStoreJson({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  try {
    const [updated] = await db
      .update(users)
      .set({
        fullName: parsed.data.fullName,
        workspaceName: parsed.data.workspaceName,
        jobTitle: parsed.data.jobTitle,
        updatedAt: new Date(),
      })
      .where(eq(users.id, auth.user.id))
      .returning();

    if (!updated) {
      return noStoreJson({ error: "Account not found." }, { status: 404 });
    }

    await logActivity(auth.user.id, "profile.updated", "Updated workspace profile details");
    return noStoreJson({ user: sanitizeUser(updated) });
  } catch (err) {
    console.error("Update profile error:", err);
    return noStoreJson({ error: "Failed to update profile." }, { status: 500 });
  }
}
