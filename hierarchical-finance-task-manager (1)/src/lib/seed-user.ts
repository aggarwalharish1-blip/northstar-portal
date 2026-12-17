import { eq } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, projects, tasks, users, type UserRow } from "@/db/schema";
import { hashPassword } from "./password";

export const DEMO_EMAIL = "demo@northstar.app";
export const DEMO_PASSWORD = "Demo1234!";
export const DEMO_FULL_NAME = "Alex Rivera";
export const DEMO_WORKSPACE_NAME = "Northstar Studio";
export const DEMO_JOB_TITLE = "Product Operations Lead";

function isoDaysFromNow(offsetDays: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export async function seedDemoWorkspaceData(userId: string): Promise<void> {
  const existingProjects = await db
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.userId, userId))
    .limit(1);

  if (existingProjects.length > 0) return;

  await insertDemoProjectsAndTasks(userId);
}

export async function resetDemoWorkspaceData(userId: string): Promise<void> {
  await db.delete(tasks).where(eq(tasks.userId, userId));
  await db.delete(projects).where(eq(projects.userId, userId));
  await insertDemoProjectsAndTasks(userId);
  await db.insert(activityLogs).values({
    userId,
    action: "demo.reset",
    summary: "Reset demo workspace to default projects and tasks",
  });
}

async function insertDemoProjectsAndTasks(userId: string): Promise<void> {
  const [authProj, launchProj, opsProj, designProj] = await db
    .insert(projects)
    .values([
      {
        userId,
        name: "Auth & Session Hardening",
        description:
          "Eliminate login redirect loops across reverse proxies, localhost previews, and embedded iframes with database-backed sessions.",
        status: "active",
        accentColor: "emerald",
        dueDate: isoDaysFromNow(4),
      },
      {
        userId,
        name: "Q2 Workspace Rollout",
        description:
          "Coordinate onboarding templates, customer migration checklists, and release communications for early-access teams.",
        status: "active",
        accentColor: "cobalt",
        dueDate: isoDaysFromNow(12),
      },
      {
        userId,
        name: "Security Audit Preparation",
        description:
          "Review active session TTLs, password hashing parameters, and audit log retention before the quarterly review.",
        status: "planning",
        accentColor: "amber",
        dueDate: isoDaysFromNow(21),
      },
      {
        userId,
        name: "Design System Refresh",
        description:
          "Unified typography tokens, elevated card contrast, and responsive navigation drawer across web views.",
        status: "completed",
        accentColor: "slate",
        dueDate: isoDaysFromNow(-3),
      },
    ])
    .returning();

  const now = new Date();

  await db.insert(tasks).values([
    {
      userId,
      projectId: authProj.id,
      title: "Verify protocol-aware Secure & SameSite cookie flags",
      notes: "Use SameSite=Lax on HTTP localhost and SameSite=None; Secure; Partitioned on HTTPS.",
      status: "done",
      priority: "high",
      dueDate: isoDaysFromNow(-1),
      completedAt: now,
    },
    {
      userId,
      projectId: authProj.id,
      title: "Add post-login /api/auth/me probe before redirecting",
      notes: "Prevents silent loops if a sandboxed iframe rejects third-party cookies.",
      status: "done",
      priority: "high",
      dueDate: isoDaysFromNow(0),
      completedAt: now,
    },
    {
      userId,
      projectId: authProj.id,
      title: "Review multi-device session revocation workflow",
      notes: "Confirm revoking other sessions keeps the current session authenticated.",
      status: "in_progress",
      priority: "medium",
      dueDate: isoDaysFromNow(2),
    },
    {
      userId,
      projectId: launchProj.id,
      title: "Finalize customer onboarding welcome sequence",
      notes: "Draft concise 3-step checklist displayed to newly registered workspaces.",
      status: "in_progress",
      priority: "high",
      dueDate: isoDaysFromNow(3),
    },
    {
      userId,
      projectId: launchProj.id,
      title: "Prepare live demo walkthrough script",
      notes: "Cover instant demo access, creating a custom account, and session diagnostics.",
      status: "todo",
      priority: "medium",
      dueDate: isoDaysFromNow(6),
    },
    {
      userId,
      projectId: launchProj.id,
      title: "Publish changelog notes for workspace v2.4",
      notes: "Highlight session reliability improvements and faster dashboard loading.",
      status: "todo",
      priority: "low",
      dueDate: isoDaysFromNow(9),
    },
    {
      userId,
      projectId: opsProj.id,
      title: "Confirm scrypt salt & timingSafeEqual password checks",
      notes: "Document password verification parameters for external security questionnaire.",
      status: "done",
      priority: "high",
      dueDate: isoDaysFromNow(1),
      completedAt: now,
    },
    {
      userId,
      projectId: opsProj.id,
      title: "Export 30-day workspace activity summary",
      notes: "Include sign-in methods, project creation, and session revocation events.",
      status: "todo",
      priority: "medium",
      dueDate: isoDaysFromNow(14),
    },
    {
      userId,
      projectId: designProj.id,
      title: "Audit focus states and keyboard navigation",
      notes: "Verified across modals, sidebar links, and task status toggles.",
      status: "done",
      priority: "medium",
      dueDate: isoDaysFromNow(-4),
      completedAt: now,
    },
  ]);

  await db.insert(activityLogs).values([
    {
      userId,
      action: "project.created",
      summary: "Created project \"Auth & Session Hardening\"",
    },
    {
      userId,
      action: "task.completed",
      summary: "Completed \"Verify protocol-aware Secure & SameSite cookie flags\"",
    },
    {
      userId,
      action: "project.created",
      summary: "Created project \"Q2 Workspace Rollout\"",
    },
    {
      userId,
      action: "task.completed",
      summary: "Completed \"Add post-login /api/auth/me probe before redirecting\"",
    },
  ]);
}

export async function ensureDemoUser(): Promise<UserRow> {
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, DEMO_EMAIL))
    .limit(1);

  if (existing[0]) {
    await seedDemoWorkspaceData(existing[0].id);
    return existing[0];
  }

  const passwordHash = hashPassword(DEMO_PASSWORD);

  const inserted = await db
    .insert(users)
    .values({
      email: DEMO_EMAIL,
      passwordHash,
      fullName: DEMO_FULL_NAME,
      workspaceName: DEMO_WORKSPACE_NAME,
      jobTitle: DEMO_JOB_TITLE,
      isDemo: true,
    })
    .onConflictDoNothing({ target: users.email })
    .returning();

  let user = inserted[0];
  if (!user) {
    const [refetched] = await db
      .select()
      .from(users)
      .where(eq(users.email, DEMO_EMAIL))
      .limit(1);
    user = refetched;
  }

  await seedDemoWorkspaceData(user.id);
  return user;
}

export async function seedNewUserStarterData(
  userId: string,
  workspaceName: string
): Promise<void> {
  const [starter] = await db
    .insert(projects)
    .values({
      userId,
      name: `${workspaceName} Kickoff`,
      description: "Your first workspace project. Edit it, add tasks, or create new projects anytime.",
      status: "active",
      accentColor: "emerald",
      dueDate: isoDaysFromNow(7),
    })
    .returning();

  await db.insert(tasks).values([
    {
      userId,
      projectId: starter.id,
      title: "Explore your active session details",
      notes: "Open the Sessions tab to verify your cookie or iframe-safe transport and expiration.",
      status: "todo",
      priority: "medium",
      dueDate: isoDaysFromNow(1),
    },
    {
      userId,
      projectId: starter.id,
      title: "Create your first custom project",
      notes: "Head to Projects and click New Project to organize your work.",
      status: "todo",
      priority: "low",
      dueDate: isoDaysFromNow(3),
    },
  ]);

  await db.insert(activityLogs).values({
    userId,
    action: "auth.signup",
    summary: `Created workspace "${workspaceName}"`,
  });
}
