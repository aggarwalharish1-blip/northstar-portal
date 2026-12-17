import { redirect } from "next/navigation";
import { AuthScreen } from "@/components/auth/auth-screen";
import { getSessionFromServerCookies } from "@/lib/auth";
import { safeInternalRedirect } from "@/lib/format";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  next?: string;
  signedOut?: string;
  reason?: string;
}>;

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const session = await getSessionFromServerCookies();
  if (session) {
    redirect(safeInternalRedirect(params.next));
  }

  return (
    <AuthScreen
      mode="login"
      nextPath={params.next ?? null}
      signedOut={params.signedOut === "1"}
      reason={params.reason ?? null}
    />
  );
}
