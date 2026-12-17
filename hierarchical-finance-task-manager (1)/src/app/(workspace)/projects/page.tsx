import { ProjectsView } from "@/components/workspace/projects-view";
import { getSessionFromServerCookies } from "@/lib/auth";
import { getUserProjects } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const session = await getSessionFromServerCookies();
  const initialProjects = session ? await getUserProjects(session.user.id) : null;
  return <ProjectsView initialProjects={initialProjects} />;
}
