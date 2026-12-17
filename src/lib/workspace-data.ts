import { and, count, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, projects, sessions, tasks } from "@/db/schema";

export interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  status: string;
  accentColor: string;
  dueDate: string | null;
  totalTasks: number;
  completedTasks: number;
  progress: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  projectId: string | null;
  projectName: string | null;
  projectAccent: string | null;
  title: string;
  notes: string;
  status: string;
  priority: string;
  dueDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityItem {
  id: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface DashboardPayload {
  stats: {
    activeProjects: number;
    totalProjects: number;
    openTasks: number;
    completedTasks: number;
    activeSessions: number;
  };
  projects: ProjectSummary[];
  focusTasks: TaskItem[];
  activities: ActivityItem[];
}

export async function getUserProjects(userId: string): Promise<ProjectSummary[]> {
  const [projectRows, taskRows] = await Promise.all([
    db
      .select()
      .from(projects)
      .where(eq(projects.userId, userId))
      .orderBy(desc(projects.updatedAt), desc(projects.createdAt)),
    db
      .select({
        projectId: tasks.projectId,
        status: tasks.status,
      })
      .from(tasks)
      .where(eq(tasks.userId, userId)),
  ]);

  const counts = new Map<string, { total: number; done: number }>();
  for (const t of taskRows) {
    if (!t.projectId) continue;
    const entry = counts.get(t.projectId) ?? { total: 0, done: 0 };
    entry.total += 1;
    if (t.status === "done") entry.done += 1;
    counts.set(t.projectId, entry);
  }

  return projectRows.map((p) => {
    const c = counts.get(p.id) ?? { total: 0, done: 0 };
    const progress =
      c.total > 0 ? Math.round((c.done / c.total) * 100) : p.status === "completed" ? 100 : 0;
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      status: p.status,
      accentColor: p.accentColor,
      dueDate: p.dueDate,
      totalTasks: c.total,
      completedTasks: c.done,
      progress,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    };
  });
}

export async function getUserTasks(userId: string): Promise<TaskItem[]> {
  const rows = await db
    .select({
      task: tasks,
      projectName: projects.name,
      projectAccent: projects.accentColor,
    })
    .from(tasks)
    .leftJoin(projects, eq(tasks.projectId, projects.id))
    .where(eq(tasks.userId, userId))
    .orderBy(desc(tasks.updatedAt), desc(tasks.createdAt));

  return rows.map(({ task, projectName, projectAccent }) => ({
    id: task.id,
    projectId: task.projectId,
    projectName: projectName ?? null,
    projectAccent: projectAccent ?? null,
    title: task.title,
    notes: task.notes,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  }));
}

export async function getDashboardData(userId: string): Promise<DashboardPayload> {
  const now = new Date();
  const [projectList, taskList, activityRows, sessionCountRows] = await Promise.all([
    getUserProjects(userId),
    getUserTasks(userId),
    db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.userId, userId))
      .orderBy(desc(activityLogs.createdAt))
      .limit(10),
    db
      .select({ value: count() })
      .from(sessions)
      .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, now))),
  ]);

  const activeProjects = projectList.filter((p) => p.status === "active").length;
  const completedTasks = taskList.filter((t) => t.status === "done").length;
  const openTasks = taskList.length - completedTasks;

  const priorityRank: Record<string, number> = { high: 0, medium: 1, low: 2 };
  const sortedFocus = [...taskList]
    .sort((a, b) => {
      if (a.status === "done" && b.status !== "done") return 1;
      if (a.status !== "done" && b.status === "done") return -1;
      return (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1);
    })
    .slice(0, 6);

  return {
    stats: {
      activeProjects,
      totalProjects: projectList.length,
      openTasks,
      completedTasks,
      activeSessions: Number(sessionCountRows[0]?.value ?? 1),
    },
    projects: projectList.slice(0, 4),
    focusTasks: sortedFocus,
    activities: activityRows.map((a) => ({
      id: a.id,
      action: a.action,
      summary: a.summary,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}
