"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Laptop,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/workspace/auth-context";
import { apiFetch, clearFallbackToken } from "@/lib/api-client";
import { formatDateTime, formatRelativeTime } from "@/lib/format";

interface SessionItem {
  id: string;
  authMethod: string;
  deviceLabel: string;
  userAgent: string;
  ipAddress: string;
  lastActiveAt: string;
  expiresAt: string;
  createdAt: string;
  isCurrent: boolean;
}

interface DiagnosticsData {
  dbOk: boolean;
  dbLatencyMs: number;
  protocol: string;
  isHttps: boolean;
  forwardedProto: string | null;
  secFetchSite: string | null;
  cookiePolicy: {
    name: string;
    httpOnly: boolean;
    path: string;
    secure: boolean;
    sameSite: string;
    partitioned: boolean;
  };
  requestAuth: {
    cookiePresent: boolean;
    bearerPresent: boolean;
    authenticated: boolean;
    transport: string | null;
  };
}

export function SessionsView() {
  const { transport } = useAuth();
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [diagnostics, setDiagnostics] = useState<DiagnosticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokingOthers, setRevokingOthers] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sessRes, diagRes] = await Promise.all([
        apiFetch("/api/sessions"),
        apiFetch("/api/auth/diagnostics"),
      ]);
      if (sessRes.ok) {
        const d = await sessRes.json();
        setSessions(d.sessions ?? []);
      }
      if (diagRes.ok) {
        setDiagnostics(await diagRes.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [sessRes, diagRes] = await Promise.all([
          apiFetch("/api/sessions"),
          apiFetch("/api/auth/diagnostics"),
        ]);
        if (cancelled) return;
        if (sessRes.ok) {
          const d = await sessRes.json();
          setSessions(d.sessions ?? []);
        }
        if (diagRes.ok) {
          setDiagnostics(await diagRes.json());
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function revokeOne(item: SessionItem) {
    setRevokingId(item.id);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/sessions/${item.id}`, { method: "DELETE" });
      if (res.ok) {
        const d = await res.json();
        if (d.revokedCurrent) {
          clearFallbackToken();
          window.location.assign("/login?signedOut=1");
          return;
        }
        setSessions((prev) => prev.filter((s) => s.id !== item.id));
        setNotice(`Revoked session on ${item.deviceLabel}.`);
      }
    } finally {
      setRevokingId(null);
    }
  }

  async function revokeAllOthers() {
    setRevokingOthers(true);
    setNotice(null);
    try {
      const res = await apiFetch("/api/sessions", { method: "DELETE" });
      if (res.ok) {
        const d = await res.json();
        setSessions((prev) => prev.filter((s) => s.isCurrent));
        setNotice(
          d.revokedCount > 0
            ? `Signed out ${d.revokedCount} other ${d.revokedCount === 1 ? "session" : "sessions"}.`
            : "No other active sessions to sign out."
        );
      }
    } finally {
      setRevokingOthers(false);
    }
  }

  const otherCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#141413]">
            Sessions &amp; Transport Diagnostics
          </h2>
          <p className="text-sm text-[#5C5A55]">
            Inspect active PostgreSQL sessions and confirm how your browser persists authentication.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E5E0] bg-white px-3.5 py-2 text-xs font-semibold text-[#2E2D2A] hover:bg-[#F5F4F0] whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {otherCount > 0 && (
            <button
              type="button"
              onClick={revokeAllOthers}
              disabled={revokingOthers}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2E2D2A] disabled:opacity-60 whitespace-nowrap"
            >
              {revokingOthers ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              Sign out other devices ({otherCount})
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#CBE4DC] bg-[#EAF4F1] px-4 py-3 text-sm text-[#0F5C4D]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Diagnostics grid */}
      <section className="rounded-3xl border border-[#E7E5E0] bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0F5C4D]" />
            <h3 className="text-base font-semibold text-[#141413]">Live transport diagnostics</h3>
          </div>
          <span className="rounded-full border border-[#CBE4DC] bg-[#EAF4F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F5C4D]">
            {transport === "cookie" ? "HttpOnly Cookie Active" : "Iframe Bearer Fallback Active"}
          </span>
        </div>

        {diagnostics ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl bg-[#F8F7F4] p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#6E6B64]">
                Database
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#141413]">
                {diagnostics.dbOk ? `Connected (${diagnostics.dbLatencyMs}ms)` : "Error"}
              </p>
              <p className="mt-0.5 text-xs text-[#6E6B64]">SHA-256 hashed tokens</p>
            </div>

            <div className="rounded-2xl bg-[#F8F7F4] p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#6E6B64]">
                Detected protocol
              </p>
              <p className="mt-1 font-mono text-sm font-semibold uppercase text-[#141413]">
                {diagnostics.protocol}
              </p>
              <p className="mt-0.5 text-xs text-[#6E6B64]">
                x-forwarded-proto: {diagnostics.forwardedProto ?? "none"}
              </p>
            </div>

            <div className="rounded-2xl bg-[#F8F7F4] p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#6E6B64]">
                Cookie flags
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#141413]">
                SameSite={diagnostics.cookiePolicy.sameSite}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#6E6B64]">
                HttpOnly · Secure={String(diagnostics.cookiePolicy.secure)}
                {diagnostics.cookiePolicy.partitioned ? " · Partitioned" : ""}
              </p>
            </div>

            <div className="rounded-2xl bg-[#F8F7F4] p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#6E6B64]">
                Request credential
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#0F5C4D]">
                {diagnostics.requestAuth.cookiePresent
                  ? "Cookie received"
                  : diagnostics.requestAuth.bearerPresent
                  ? "Bearer received"
                  : "None"}
              </p>
              <p className="mt-0.5 text-xs text-[#6E6B64]">
                sec-fetch-site: {diagnostics.secFetchSite ?? "n/a"}
              </p>
            </div>
          </div>
        ) : (
          <div className="h-24 animate-pulse rounded-2xl bg-[#F1EFEA]" />
        )}

        <p className="mt-4 text-xs leading-relaxed text-[#5C5A55]">
          Why logins stay active: cookie flags are computed from the live request protocol (instead
          of hardcoding <code className="font-mono text-[#141413]">Secure</code> for{" "}
          <code className="font-mono text-[#141413]">NODE_ENV=production</code>), HTTPS sessions
          include <code className="font-mono text-[#141413]">SameSite=None; Partitioned</code> for
          embedded previews, and login verifies <code className="font-mono text-[#141413]">/api/auth/me</code>{" "}
          before navigating so blocked cookies seamlessly fall back to a database-backed Bearer token
          without redirecting in a loop.
        </p>
      </section>

      {/* Active sessions list */}
      <section className="overflow-hidden rounded-3xl border border-[#E7E5E0] bg-white">
        <div className="border-b border-[#EFECE6] px-5 py-4 sm:px-6">
          <h3 className="text-base font-semibold text-[#141413]">
            Active sessions ({sessions.length})
          </h3>
        </div>

        {loading && sessions.length === 0 ? (
          <div className="p-6">
            <div className="h-20 animate-pulse rounded-2xl bg-[#F1EFEA]" />
          </div>
        ) : (
          <ul className="divide-y divide-[#EFECE6]">
            {sessions.map((item) => (
              <li
                key={item.id}
                className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      item.isCurrent
                        ? "bg-[#EAF4F1] text-[#0F5C4D]"
                        : "bg-[#F1EFEA] text-[#5C5A55]"
                    }`}
                  >
                    <Laptop className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[#141413]">{item.deviceLabel}</p>
                      {item.isCurrent && (
                        <span className="rounded-full bg-[#EAF4F1] px-2 py-0.5 text-[10px] font-semibold text-[#0F5C4D]">
                          Current session
                        </span>
                      )}
                      <span className="rounded-full bg-[#F1EFEA] px-2 py-0.5 font-mono text-[10px] uppercase text-[#5C5A55]">
                        {item.authMethod}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#6E6B64]">
                      IP {item.ipAddress} · Last active {formatRelativeTime(item.lastActiveAt)} ·
                      Expires {formatDateTime(item.expiresAt)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => revokeOne(item)}
                  disabled={revokingId === item.id}
                  className="inline-flex items-center justify-center gap-1.5 self-start rounded-xl border border-[#E7E5E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A4843] hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#BE123C] disabled:opacity-50 sm:self-auto whitespace-nowrap shrink-0"
                >
                  {revokingId === item.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  {item.isCurrent ? "Sign out" : "Revoke"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
