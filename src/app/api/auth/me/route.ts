import { getSessionFromRequest, noStoreJson, unauthorizedResponse } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const verified = await getSessionFromRequest(req);
  if (!verified) {
    return unauthorizedResponse("No active session found.");
  }

  return noStoreJson({
    user: verified.user,
    session: verified.session,
    transport: verified.transport,
  });
}
