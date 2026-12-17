import { db } from "@/db";
import { projects } from "@/db/schema";
import {
  getSessionFromRequest,
  logActivity,
  noStoreJson,
  unauthorizedResponse,
} from "@/lib/auth";
import { createProjectSchema, firstZodError } from "@/lib/validation";
import { getUserProjects } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  try {
    const items = await getUserProjects(auth.user.id);
    return noStoreJson({ projects: items });
  } catch (err) {
    console.error("List projects error:", err);
    return noStoreJson({ error: "Failed to load projects." }, { status: 500 });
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

  const parsed = createProjectSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson({ error: firstZodError(parsed.error) }, { status: 400 });
  }

  const dueDate = parsed.data.dueDate ? parsed.data.dueDate : null;

  try {
    const [created] = await db
      .insert(projects)
      .values({
        userId: auth.user.id,
        name: parsed.data.name,
        description: parsed.data.description,
        status: parsed.data.status,
        accentColor: parsed.data.accentColor,
        dueDate,
      })
      .returning();

    await logActivity(auth.user.id, "project.created", `Created project "${created.name}"`);

    return noStoreJson(
      {
        project: {
          id: created.id,
          name: created.name,
          description: created.description,
          status: created.status,
          accentColor: created.accentColor,
          dueDate: created.dueDate,
          totalTasks: 0,
          completedTasks: 0,
          progress: created.status === "completed" ? 100 : 0,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create project error:", err);
    return noStoreJson({ error: "Failed to create project." }, { status: 500 });
  }
}
