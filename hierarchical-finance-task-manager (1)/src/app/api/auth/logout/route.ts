import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  deleteSessionByToken,
  extractBearerToken,
  parseCookieHeader,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const cookieToken = parseCookieHeader(req.headers.get("cookie"), SESSION_COOKIE_NAME);
  const bearerToken = extractBearerToken(req);

  const tokensToDelete = new Set<string>();
  if (cookieToken) tokensToDelete.add(cookieToken);
  if (bearerToken) tokensToDelete.add(bearerToken);

  try {
    for (const tok of tokensToDelete) {
      await deleteSessionByToken(tok);
    }
  } catch (err) {
    console.error("Logout cleanup error:", err);
  }

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  return res;
}
