import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { projects, tasks } from "@/db/schema";
import {
  getSessionFromRequest,
  logActivity,
  noStoreJson,
  unauthorizedResponse,
} from "@/lib/auth";
import { firstZodError, updateTaskSchema, uuidParamSchema } from "@/lib/validation";
import { getUserTasks } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, context: RouteContext) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return noStoreJson({ error: "Invalid task ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return noStoreJson({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = updateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  try {
    const [existing] = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, auth.user.id)))
      .limit(1);

    if (!existing) {
      return noStoreJson({ error: "Task not found." }, { status: 404 });
    }

    const updates: Partial<typeof tasks.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (parsed.data.title !== undefined) updates.title = parsed.data.title;
    if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes;
    if (parsed.data.priority !== undefined) updates.priority = parsed.data.priority;
    if (parsed.data.dueDate !== undefined) {
      updates.dueDate = parsed.data.dueDate ? parsed.data.dueDate : null;
    }

    if (parsed.data.projectId !== undefined) {
      const nextProjectId = parsed.data.projectId ? parsed.data.projectId : null;
      if (nextProjectId) {
        const [proj] = await db
          .select({ id: projects.id })
          .from(projects)
          .where(and(eq(projects.id, nextProjectId), eq(projects.userId, auth.user.id)))
          .limit(1);
        if (!proj) {
          return noStoreJson({ error: "Selected project was not found." }, { status: 404 });
        }
      }
      updates.projectId = nextProjectId;
    }

    let becameDone = false;
    if (parsed.data.status !== undefined) {
      updates.status = parsed.data.status;
      if (parsed.data.status === "done" && existing.status !== "done") {
        updates.completedAt = new Date();
        becameDone = true;
      } else if (parsed.data.status !== "done") {
        updates.completedAt = null;
      }
    }

    const [updated] = await db
      .update(tasks)
      .set(updates)
      .where(and(eq(tasks.id, id), eq(tasks.userId, auth.user.id)))
      .returning();

    if (becameDone) {
      await logActivity(auth.user.id, "task.completed", `Completed "${updated.title}"`);
    }

    const all = await getUserTasks(auth.user.id);
    const enriched = all.find((t) => t.id === updated.id);
    return noStoreJson({ task: enriched });
  } catch (err) {
    console.error("Update task error:", err);
    return noStoreJson({ error: "Failed to update task." }, { status: 500 });
  }
}

export async function DELETE(req: Request, context: RouteContext) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  const { id } = await context.params;
  if (!uuidParamSchema.safeParse(id).success) {
    return noStoreJson({ error: "Invalid task ID." }, { status: 400 });
  }

  try {
    const [deleted] = await db
      .delete(tasks)
      .where(and(eq(tasks.id, id), eq(tasks.userId, auth.user.id)))
      .returning();

    if (!deleted) {
      return noStoreJson({ error: "Task not found." }, { status: 404 });
    }

    await logActivity(auth.user.id, "task.deleted", `Deleted task "${deleted.title}"`);
    return noStoreJson({ ok: true, id: deleted.id });
  } catch (err) {
    console.error("Delete task error:", err);
    return noStoreJson({ error: "Failed to delete task." }, { status: 500 });
  }
}
