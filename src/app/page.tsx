import { redirect } from "next/navigation";
import { getSessionFromServerCookies } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSessionFromServerCookies();
  if (session) {
    redirect("/dashboard");
  }
  redirect("/login");
}
