"use client";

const FALLBACK_STORAGE_KEY = "ns_session_fallback_v1";

let inMemoryToken: string | null = null;

export function getFallbackToken(): string | null {
  if (inMemoryToken) return inMemoryToken;
  if (typeof window === "undefined") return null;
  try {
    const stored = window.sessionStorage.getItem(FALLBACK_STORAGE_KEY);
    if (stored && stored.length >= 16) {
      inMemoryToken = stored;
      return stored;
    }
  } catch {
    // sessionStorage unavailable in restricted sandboxed iframe
  }
  return null;
}

export function setFallbackToken(token: string): boolean {
  inMemoryToken = token;
  if (typeof window === "undefined") return false;
  try {
    window.sessionStorage.setItem(FALLBACK_STORAGE_KEY, token);
    return true;
  } catch {
    return false;
  }
}

export function clearFallbackToken(): void {
  inMemoryToken = null;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(FALLBACK_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const fallback = getFallbackToken();
  if (fallback && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${fallback}`);
  }

  return fetch(input, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });
}

export type VerifiedAuthMode = "cookie" | "bearer-storage" | "bearer-memory";

export interface AuthVerificationResult {
  ok: boolean;
  mode?: VerifiedAuthMode;
  error?: string;
}

/**
 * Verifies that the browser actually persisted the HttpOnly session cookie before
 * navigating to a protected route. If an embedded cross-site iframe blocks third-party
 * cookies (e.g. Safari ITP), falls back to the DB-backed opaque Bearer session token
 * so the user is never bounced back into a login loop.
 */
export async function verifySessionAfterAuth(
  fallbackToken?: string
): Promise<AuthVerificationResult> {
  clearFallbackToken();

  try {
    const cookieProbe = await fetch("/api/auth/me", {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    });

    if (cookieProbe.ok) {
      return { ok: true, mode: "cookie" };
    }
  } catch {
    // Continue to fallback verification if transient error occurred
  }

  if (!fallbackToken || fallbackToken.length < 16) {
    return {
      ok: false,
      error:
        "Your browser blocked the session cookie and no fallback token was returned. Try opening this app in a dedicated tab.",
    };
  }

  const stored = setFallbackToken(fallbackToken);

  try {
    const bearerProbe = await fetch("/api/auth/me", {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${fallbackToken}`,
      },
    });

    if (bearerProbe.ok) {
      return { ok: true, mode: stored ? "bearer-storage" : "bearer-memory" };
    }
  } catch {
    // fall through to error
  }

  clearFallbackToken();
  return {
    ok: false,
    error:
      "We created your session on the server, but this browser blocked both cookies and session headers. Please open the app directly in a new tab.",
  };
}
