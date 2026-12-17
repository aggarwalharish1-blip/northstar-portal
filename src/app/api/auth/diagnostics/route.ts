import { sql } from "drizzle-orm";
import { db } from "@/db";
import {
  buildSessionCookieConfig,
  detectRequestProtocol,
  extractBearerToken,
  getSessionFromRequest,
  noStoreJson,
  parseCookieHeader,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const started = Date.now();
  let dbOk = false;
  try {
    await db.execute(sql`select 1`);
    dbOk = true;
  } catch {
    dbOk = false;
  }
  const dbLatencyMs = Date.now() - started;

  const proto = detectRequestProtocol(req);
  const cookieConfig = buildSessionCookieConfig(req, 3600);
  const hasCookieHeader = Boolean(parseCookieHeader(req.headers.get("cookie"), SESSION_COOKIE_NAME));
  const hasBearerHeader = Boolean(extractBearerToken(req));
  const verified = dbOk ? await getSessionFromRequest(req) : null;

  return noStoreJson({
    ok: dbOk,
    dbOk,
    dbLatencyMs,
    protocol: proto.protocol,
    isHttps: proto.isHttps,
    forwardedProto: proto.forwardedProto,
    secFetchSite: proto.secFetchSite,
    secFetchDest: proto.secFetchDest,
    cookiePolicy: {
      name: SESSION_COOKIE_NAME,
      httpOnly: cookieConfig.httpOnly,
      path: cookieConfig.path,
      secure: cookieConfig.secure,
      sameSite: cookieConfig.sameSite,
      partitioned: Boolean("partitioned" in cookieConfig && cookieConfig.partitioned),
    },
    requestAuth: {
      cookiePresent: hasCookieHeader,
      bearerPresent: hasBearerHeader,
      authenticated: Boolean(verified),
      transport: verified?.transport ?? null,
    },
  });
}
