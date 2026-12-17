import { getSessionFromRequest, noStoreJson, unauthorizedResponse } from "@/lib/auth";
import { getDashboardData } from "@/lib/workspace-data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  try {
    const data = await getDashboardData(auth.user.id);
    return noStoreJson(data);
  } catch (err) {
    console.error("Dashboard load error:", err);
    return noStoreJson({ error: "Failed to load dashboard data." }, { status: 500 });
  }
}
