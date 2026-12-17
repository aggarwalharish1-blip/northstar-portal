import { getSessionFromRequest, noStoreJson, unauthorizedResponse } from "@/lib/auth";
import { resetDemoWorkspaceData } from "@/lib/seed-user";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await getSessionFromRequest(req);
  if (!auth) return unauthorizedResponse();

  if (!auth.user.isDemo) {
    return noStoreJson(
      { error: "Demo reset is only available for the demo workspace." },
      { status: 403 }
    );
  }

  try {
    await resetDemoWorkspaceData(auth.user.id);
    return noStoreJson({ ok: true });
  } catch (err) {
    console.error("Reset demo error:", err);
    return noStoreJson({ error: "Failed to reset demo workspace." }, { status: 500 });
  }
}
