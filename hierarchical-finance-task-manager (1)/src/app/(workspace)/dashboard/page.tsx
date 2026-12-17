import { DashboardView } from "@/components/workspace/dashboard-view";
import { getSessionFromServerCookies } from "@/lib/auth";
import { getDashboardData } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSessionFromServerCookies();
  const initialData = session ? await getDashboardData(session.user.id) : null;
  return <DashboardView initialData={initialData} />;
}
