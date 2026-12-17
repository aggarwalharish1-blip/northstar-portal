import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { activityLogs, sessions, users, type SessionRow, type UserRow } from "@/db/schema";

export const SESSION_COOKIE_NAME = "ns_session";
export const STANDARD_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const DEMO_SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 hours
const LAST_ACTIVE_THROTTLE_MS = 60 * 1000;

export type SessionTransport = "cookie" | "bearer";

export interface PublicUser {
  id: string;
  email: string;
  fullName: string;
  workspaceName: string;
  jobTitle: string;
  isDemo: boolean;
  createdAt: string;
}

export interface PublicSessionInfo {
  id: string;
  authMethod: string;
  userAgent: string;
  ipAddress: string;
  lastActiveAt: string;
  expiresAt: string;
  createdAt: string;
  transport: SessionTransport;
}

export interface VerifiedSession {
  user: PublicUser;
  session: PublicSessionInfo;
  transport: SessionTransport;
}

export function sanitizeUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    workspaceName: row.workspaceName,
    jobTitle: row.jobTitle,
    isDemo: row.isDemo,
    createdAt: row.createdAt.toISOString(),
  };
}

export function sanitizeSession(
  row: SessionRow,
  transport: SessionTransport
): PublicSessionInfo {
  return {
    id: row.id,
    authMethod: row.authMethod,
    userAgent: row.userAgent,
    ipAddress: row.ipAddress,
    lastActiveAt: row.lastActiveAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    transport,
  };
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function detectRequestProtocol(req: Request): {
  protocol: "http" | "https";
  isHttps: boolean;
  forwardedProto: string | null;
  host: string | null;
  secFetchSite: string | null;
  secFetchDest: string | null;
} {
  const forwardedProto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase() ?? null;
  const forwardedSsl = req.headers.get("x-forwarded-ssl")?.trim().toLowerCase();
  const forwarded = req.headers.get("forwarded")?.toLowerCase() ?? "";
  const cfVisitor = req.headers.get("cf-visitor")?.toLowerCase() ?? "";
  const origin = req.headers.get("origin")?.trim().toLowerCase() ?? "";
  const referer = req.headers.get("referer")?.trim().toLowerCase() ?? "";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const secFetchSite = req.headers.get("sec-fetch-site");
  const secFetchDest = req.headers.get("sec-fetch-dest");

  let urlProto: string | null = null;
  try {
    urlProto = new URL(req.url).protocol.replace(":", "").toLowerCase();
  } catch {
    urlProto = null;
  }

  const isHttps =
    forwardedProto === "https" ||
    forwardedSsl === "on" ||
    /proto=https\b/.test(forwarded) ||
    cfVisitor.includes('"scheme":"https"') ||
    origin.startsWith("https://") ||
    (!origin && referer.startsWith("https://")) ||
    (!forwardedProto && urlProto === "https");

  return {
    protocol: isHttps ? "https" : "http",
    isHttps,
    forwardedProto,
    host,
    secFetchSite,
    secFetchDest,
  };
}

/**
 * Computes cookie attributes from the actual incoming request protocol rather than
 * `process.env.NODE_ENV`, preventing silent cookie drops on HTTP localhost/proxy
 * production previews and enabling CHIPS partitioned cookies inside HTTPS iframes.
 */
export function buildSessionCookieConfig(req: Request, maxAge: number) {
  const { isHttps } = detectRequestProtocol(req);
  return {
    httpOnly: true,
    path: "/",
    maxAge,
    secure: isHttps,
    sameSite: (isHttps ? "none" : "lax") as "none" | "lax",
    ...(isHttps ? { partitioned: true } : {}),
  };
}

export function attachSessionCookie(
  res: NextResponse,
  req: Request,
  token: string,
  maxAge: number
) {
  const config = buildSessionCookieConfig(req, maxAge);
  res.cookies.set(SESSION_COOKIE_NAME, token, config);
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  return config;
}

export function clearSessionCookie(res: NextResponse, req: Request) {
  const config = buildSessionCookieConfig(req, 0);
  res.cookies.set(SESSION_COOKIE_NAME, "", config);
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
}

export function noStoreJson(body: unknown, init?: ResponseInit): NextResponse {
  const res = NextResponse.json(body, init);
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  return res;
}

export function extractClientMeta(req: Request): { userAgent: string; ipAddress: string } {
  const rawUa = req.headers.get("user-agent") ?? "Unknown browser";
  const userAgent = rawUa.slice(0, 240);
  const forwardedFor = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const ipAddress = (forwardedFor || realIp || "127.0.0.1").slice(0, 64);
  return { userAgent, ipAddress };
}

export async function createDbSession(params: {
  userId: string;
  isDemo: boolean;
  authMethod: "password" | "signup" | "demo";
  req: Request;
}): Promise<{ token: string; maxAge: number; sessionRow: SessionRow }> {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const maxAge = params.isDemo ? DEMO_SESSION_TTL_SECONDS : STANDARD_SESSION_TTL_SECONDS;
  const expiresAt = new Date(Date.now() + maxAge * 1000);
  const { userAgent, ipAddress } = extractClientMeta(params.req);

  const [sessionRow] = await db
    .insert(sessions)
    .values({
      userId: params.userId,
      tokenHash,
      authMethod: params.authMethod,
      userAgent,
      ipAddress,
      expiresAt,
      lastActiveAt: new Date(),
    })
    .returning();

  return { token, maxAge, sessionRow };
}

export function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      const val = part.slice(eqIdx + 1).trim();
      if (!val) return null;
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return null;
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.get("authorization");
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  return token.length >= 16 ? token : null;
}

async function lookupTokenInDb(
  rawToken: string,
  transport: SessionTransport
): Promise<VerifiedSession | null> {
  if (!rawToken || rawToken.length < 16) return null;
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      session: sessions,
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  if (now.getTime() - row.session.lastActiveAt.getTime() > LAST_ACTIVE_THROTTLE_MS) {
    await db
      .update(sessions)
      .set({ lastActiveAt: now })
      .where(eq(sessions.id, row.session.id))
      .catch(() => {});
  }

  return {
    user: sanitizeUser(row.user),
    session: sanitizeSession(row.session, transport),
    transport,
  };
}

export async function getSessionFromRequest(req: Request): Promise<VerifiedSession | null> {
  const cookieToken = parseCookieHeader(req.headers.get("cookie"), SESSION_COOKIE_NAME);
  if (cookieToken) {
    const found = await lookupTokenInDb(cookieToken, "cookie");
    if (found) return found;
  }

  const bearerToken = extractBearerToken(req);
  if (bearerToken) {
    const found = await lookupTokenInDb(bearerToken, "bearer");
    if (found) return found;
  }

  return null;
}

export async function getSessionFromServerCookies(): Promise<VerifiedSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    return await lookupTokenInDb(token, "cookie");
  } catch {
    return null;
  }
}

export async function deleteSessionByToken(rawToken: string): Promise<void> {
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export async function logActivity(userId: string, action: string, summary: string): Promise<void> {
  await db
    .insert(activityLogs)
    .values({
      userId,
      action,
      summary,
    })
    .catch(() => {});
}

export function unauthorizedResponse(message = "Authentication required"): NextResponse {
  return noStoreJson({ error: message, code: "UNAUTHORIZED" }, { status: 401 });
}

export function describeUserAgent(ua: string): string {
  const lower = ua.toLowerCase();
  let browser = "Browser";
  if (lower.includes("edg/")) browser = "Edge";
  else if (lower.includes("chrome/") && !lower.includes("chromium")) browser = "Chrome";
  else if (lower.includes("firefox/")) browser = "Firefox";
  else if (lower.includes("safari/") && !lower.includes("chrome")) browser = "Safari";
  else if (lower.includes("curl/")) browser = "cURL";
  else if (lower.includes("playwright") || lower.includes("headless")) browser = "Headless Chromium";

  let os = "Device";
  if (lower.includes("mac os") || lower.includes("macintosh")) os = "macOS";
  else if (lower.includes("windows")) os = "Windows";
  else if (lower.includes("iphone") || lower.includes("ipad")) os = "iOS";
  else if (lower.includes("android")) os = "Android";
  else if (lower.includes("linux")) os = "Linux";

  return `${browser} on ${os}`;
}
