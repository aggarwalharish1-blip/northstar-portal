import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { projects } from "@/db/schema";
import {
  getSessionFromRequest,
  logActivity,
  noStoreJson,
  unauthorizedResponse,
} from "@/lib/auth";
import { firstZodError, updateProjectSchema, uuidParamSchema } from "@/lib/validation";
import { getUserProjects } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: Request, context: RouteContext) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return noStoreJson({ error: "Invalid project ID." }, { status: 400 });
  }

  const all = await getUserProjects(auth.user.id);
  const found = all.find((p) => p.id === id);
  if (!found) {
    return noStoreJson({ error: "Project not found." }, { status: 404 });
  }
  return noStoreJson({ project: found });
}

export async function PATCH(req: Request, context: RouteContext) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return noStoreJson({ error: "Invalid project ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return noStoreJson({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = updateProjectSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const updates: Partial<typeof projects.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.description !== undefined) updates.description = parsed.data.description;
  if (parsed.data.status !== undefined) updates.status = parsed.data.status;
  if (parsed.data.accentColor !== undefined) updates.accentColor = parsed.data.accentColor;
  if (parsed.data.dueDate !== undefined) {
    updates.dueDate = parsed.data.dueDate ? parsed.data.dueDate : null;
  }

  try {
    const [updated] = await db
      .update(projects)
      .set(updates)
      .where(and(eq(projects.id, id), eq(projects.userId, auth.user.id)))
      .returning();

    if (!updated) {
      return noStoreJson({ error: "Project not found." }, { status: 404 });
    }

    await logActivity(auth.user.id, "project.updated", `Updated project "${updated.name}"`);

    const all = await getUserProjects(auth.user.id);
    const summary = all.find((p) => p.id === updated.id);
    return noStoreJson({ project: summary });
  } catch (err) {
    console.error("Update project error:", err);
    return noStoreJson({ error: "Failed to update project." }, { status: 500 });
  }
}

export async function DELETE(req: Request, context: RouteContext) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return noStoreJson({ error: "Invalid project ID." }, { status: 400 });
  }

  try {
    const [deleted] = await db
      .delete(projects)
      .where(and(eq(projects.id, id), eq(projects.userId, auth.user.id)))
      .returning();

    if (!deleted) {
      return noStoreJson({ error: "Project not found." }, { status: 404 });
    }

    await logActivity(auth.user.id, "project.deleted", `Deleted project "${deleted.name}"`);
    return noStoreJson({ ok: true, id: deleted.id });
  } catch (err) {
    console.error("Delete project error:", err);
    return noStoreJson({ error: "Failed to delete project." }, { status: 500 });
  }
}
