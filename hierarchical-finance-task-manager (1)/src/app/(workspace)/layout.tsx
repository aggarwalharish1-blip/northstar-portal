import type { ReactNode } from "react";
import { WorkspaceShell } from "@/components/workspace/workspace-shell";
import { getSessionFromServerCookies } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const session = await getSessionFromServerCookies();
  return <WorkspaceShell initialSession={session}>{children}</WorkspaceShell>;
}
