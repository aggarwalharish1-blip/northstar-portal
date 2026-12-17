import { redirect } from "next/navigation";
import { AuthScreen } from "@/components/auth/auth-screen";
import { getSessionFromServerCookies } from "@/lib/auth";
import { safeInternalRedirect } from "@/lib/format";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  next?: string;
}>;

export default async function RegisterPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const session = await getSessionFromServerCookies();
  if (session) {
    redirect(safeInternalRedirect(params.next));
  }

  return <AuthScreen mode="register" nextPath={params.next ?? null} />;
}
