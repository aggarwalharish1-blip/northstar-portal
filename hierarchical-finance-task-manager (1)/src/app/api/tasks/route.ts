import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { projects, tasks } from "@/db/schema";
import {
  getSessionFromRequest,
  logActivity,
  noStoreJson,
  unauthorizedResponse,
} from "@/lib/auth";
import { createTaskSchema, firstZodError } from "@/lib/validation";
import { getUserTasks } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  try {
    const items = await getUserTasks(auth.user.id);
    return noStoreJson({ tasks: items });
  } catch (err) {
    console.error("List tasks error:", err);
    return noStoreJson({ error: "Failed to load tasks." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return noStoreJson({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const projectId = parsed.data.projectId ? parsed.data.projectId : null;
  const dueDate = parsed.data.dueDate ? parsed.data.dueDate : null;

  try {
    let projectName: string | null = null;
    let projectAccent: string | null = null;

    if (projectId) {
      const [proj] = await db
        .select({ id: projects.id, name: projects.name, accentColor: projects.accentColor })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, auth.user.id)))
        .limit(1);

      if (!proj) {
        return noStoreJson({ error: "Selected project was not found." }, { status: 404 });
      }
      projectName = proj.name;
      projectAccent = proj.accentColor;
    }

    const completedAt = parsed.data.status === "done" ? new Date() : null;

    const [created] = await db
      .insert(tasks)
      .values({
        userId: auth.user.id,
        projectId,
        title: parsed.data.title,
        notes: parsed.data.notes,
        status: parsed.data.status,
        priority: parsed.data.priority,
        dueDate,
        completedAt,
      })
      .returning();

    await logActivity(auth.user.id, "task.created", `Added task "${created.title}"`);

    return noStoreJson(
      {
        task: {
          id: created.id,
          projectId: created.projectId,
          projectName,
          projectAccent,
          title: created.title,
          notes: created.notes,
          status: created.status,
          priority: created.priority,
          dueDate: created.dueDate,
          completedAt: created.completedAt ? created.completedAt.toISOString() : null,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create task error:", err);
    return noStoreJson({ error: "Failed to create task." }, { status: 500 });
  }
}
