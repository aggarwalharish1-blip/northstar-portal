import { TasksView } from "@/components/workspace/tasks-view";
import { getSessionFromServerCookies } from "@/lib/auth";
import { getUserProjects, getUserTasks } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  project?: string;
  status?: string;
  new?: string;
}>;

export default async function TasksPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const session = await getSessionFromServerCookies();

  const [initialTasks, initialProjects] = session
    ? await Promise.all([getUserTasks(session.user.id), getUserProjects(session.user.id)])
    : [null, null];

  const validStatuses = new Set(["todo", "in_progress", "done"]);
  const defaultStatus =
    params.status && validStatuses.has(params.status) ? params.status : "all";

  return (
    <TasksView
      key={`${params.project ?? "all"}-${defaultStatus}-${params.new ?? "0"}`}
      initialTasks={initialTasks}
      initialProjects={initialProjects}
      defaultProjectFilter={params.project || "all"}
      defaultStatusFilter={defaultStatus}
      openNewOnMount={params.new === "1"}
    />
  );
}
