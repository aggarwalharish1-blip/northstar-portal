"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import {
  clearFallbackToken,
  getFallbackToken,
  verifySessionAfterAuth,
} from "@/lib/api-client";
import { safeInternalRedirect } from "@/lib/format";

interface AuthScreenProps {
  mode: "login" | "register";
  nextPath?: string | null;
  signedOut?: boolean;
  reason?: string | null;
}

interface DiagnosticsPayload {
  dbOk: boolean;
  dbLatencyMs: number;
  protocol: "http" | "https";
  isHttps: boolean;
  cookiePolicy: {
    httpOnly: boolean;
    secure: boolean;
    sameSite: string;
    partitioned: boolean;
  };
  requestAuth: {
    cookiePresent: boolean;
    authenticated: boolean;
  };
}

export function AuthScreen({ mode, nextPath, signedOut, reason }: AuthScreenProps) {
  const router = useRouter();
  const destination = safeInternalRedirect(nextPath);

  const [fullName, setFullName] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [statusLabel, setStatusLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showOpenTabHint, setShowOpenTabHint] = useState(false);

  const [diagOpen, setDiagOpen] = useState(false);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diag, setDiag] = useState<DiagnosticsPayload | null>(null);
  const inIframe = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    },
    () => false
  );

  useEffect(() => {
    // If the user already holds a valid fallback Bearer session in an iframe
    // that blocks cookies, verify it once and take them straight in.
    if (signedOut) {
      clearFallbackToken();
      return;
    }

    const existingFallback = getFallbackToken();
    if (!existingFallback) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          headers: { Authorization: `Bearer ${existingFallback}` },
        });
        if (!cancelled && res.ok) {
          window.location.replace(destination);
        } else if (!cancelled) {
          clearFallbackToken();
        }
      } catch {
        // stay on login page
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [destination, signedOut]);

  async function finalizeAuth(fallbackToken?: string) {
    setStatusLabel("Verifying session persistence…");
    const verification = await verifySessionAfterAuth(fallbackToken);

    if (!verification.ok) {
      setStatusLabel(null);
      setError(
        verification.error ??
          "Session could not be verified. Please open this page in a standalone tab."
      );
      setShowOpenTabHint(true);
      return false;
    }

    setStatusLabel(
      verification.mode === "cookie"
        ? "Session verified — opening workspace…"
        : "Iframe-safe session active — opening workspace…"
    );

    if (verification.mode === "bearer-memory") {
      router.replace(destination);
      router.refresh();
    } else {
      window.location.assign(destination);
    }
    return true;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setShowOpenTabHint(false);
    setSubmitting(true);
    setStatusLabel(mode === "login" ? "Signing you in…" : "Creating your account…");

    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email, password }
          : { fullName, email, password, workspaceName };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error ?? "Authentication failed. Please check your details.");
        setStatusLabel(null);
        setSubmitting(false);
        return;
      }

      const ok = await finalizeAuth(data.fallbackToken);
      if (!ok) {
        setSubmitting(false);
      }
    } catch {
      setError("Network error while reaching the authentication server. Please retry.");
      setStatusLabel(null);
      setSubmitting(false);
    }
  }

  async function handleDemoAccess() {
    setError(null);
    setShowOpenTabHint(false);
    setDemoLoading(true);
    setStatusLabel("Preparing instant demo workspace…");

    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error ?? "Unable to start demo access right now.");
        setStatusLabel(null);
        setDemoLoading(false);
        return;
      }

      const ok = await finalizeAuth(data.fallbackToken);
      if (!ok) {
        setDemoLoading(false);
      }
    } catch {
      setError("Network error while starting demo access. Please try again.");
      setStatusLabel(null);
      setDemoLoading(false);
    }
  }

  async function toggleDiagnostics() {
    const nextOpen = !diagOpen;
    setDiagOpen(nextOpen);
    if (!nextOpen || diag) return;
    setDiagLoading(true);
    try {
      const res = await fetch("/api/auth/diagnostics", {
        credentials: "include",
        cache: "no-store",
      });
      if (res.ok) {
        setDiag(await res.json());
      }
    } finally {
      setDiagLoading(false);
    }
  }

  function fillDemoCredentials() {
    setEmail("demo@northstar.app");
    setPassword("Demo1234!");
    setError(null);
  }

  const busy = submitting || demoLoading;

  return (
    <div className="grid min-h-screen w-full lg:grid-cols-[1.08fr_1fr]">
      {/* Left editorial architectural panel */}
      <aside className="relative hidden overflow-hidden bg-[#0E241E] lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-14">
        <Image
          src="/images/auth-architectural.png"
          alt="Sunlit architectural travertine arches with fluted emerald glass partitions"
          fill
          priority
          sizes="(min-width: 1024px) 52vw, 0vw"
          className="object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(11, 31, 25, 0.72) 0%, rgba(11, 31, 25, 0.28) 42%, rgba(10, 26, 21, 0.88) 100%)",
          }}
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark inverted className="h-9 w-9" />
            <div className="leading-tight">
              <span className="block text-base font-semibold tracking-tight text-white">
                Northstar
              </span>
              <span className="block text-xs text-white/70">Workspace Portal</span>
            </div>
          </div>

          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/25 px-3 py-1.5 text-xs font-medium text-white/90 backdrop-blur-md whitespace-nowrap">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Option B · Session Guard
          </span>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-200/90">
              Reliable Workspace Access
            </p>
            <h1 className="text-3xl font-semibold leading-[1.14] tracking-tight text-white xl:text-[2.35rem]">
              Sign in once. Stay signed in across every view.
            </h1>
            <p className="text-[15px] leading-relaxed text-white/80">
              Built with PostgreSQL-backed sessions, protocol-aware cookies, and an automatic
              pre-redirect check so both demo access and newly created accounts land straight in
              your workspace.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 border-t border-white/15 pt-5">
            <div className="rounded-2xl border border-white/15 bg-black/25 p-3.5 backdrop-blur-md">
              <Database className="mb-2 h-4 w-4 text-emerald-300" />
              <p className="text-xs font-semibold text-white">DB Sessions</p>
              <p className="mt-0.5 text-[11px] leading-snug text-white/70">
                SHA-256 hashed tokens in Postgres
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-black/25 p-3.5 backdrop-blur-md">
              <ShieldCheck className="mb-2 h-4 w-4 text-emerald-300" />
              <p className="text-xs font-semibold text-white">Proxy-Aware</p>
              <p className="mt-0.5 text-[11px] leading-snug text-white/70">
                HTTP localhost &amp; HTTPS CHIPS safe
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-black/25 p-3.5 backdrop-blur-md">
              <Sparkles className="mb-2 h-4 w-4 text-emerald-300" />
              <p className="text-xs font-semibold text-white">Loop-Free</p>
              <p className="mt-0.5 text-[11px] leading-snug text-white/70">
                Verified before leaving login
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Right auth form panel */}
      <main className="flex flex-col items-center justify-center px-5 py-8 sm:px-8 lg:px-12">
        <div className="w-full max-w-[440px]">
          {/* Mobile brand header */}
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-8 w-8" />
              <span className="text-base font-semibold tracking-tight text-[#141413]">
                Northstar
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CBE4DC] bg-[#EAF4F1] px-2.5 py-1 text-[11px] font-semibold text-[#0F5C4D]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0F5C4D]" />
              Option B
            </span>
          </div>

          <div className="rounded-3xl border border-[#E7E5E0] bg-white p-6 shadow-[0_14px_40px_rgba(20,20,19,0.05)] sm:p-8">
            {/* Mode switcher */}
            <div
              className="mb-6 grid grid-cols-2 rounded-xl border border-[#E7E5E0] bg-[#F8F7F4] p-1"
              role="tablist"
              aria-label="Authentication mode"
            >
              <Link
                href={nextPath ? `/login?next=${encodeURIComponent(destination)}` : "/login"}
                role="tab"
                aria-selected={mode === "login"}
                className={`flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === "login"
                    ? "bg-white text-[#141413] shadow-[0_1px_3px_rgba(20,20,19,0.08)]"
                    : "text-[#5C5A55] hover:text-[#141413]"
                }`}
              >
                Sign in
              </Link>
              <Link
                href={nextPath ? `/register?next=${encodeURIComponent(destination)}` : "/register"}
                role="tab"
                aria-selected={mode === "register"}
                className={`flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === "register"
                    ? "bg-white text-[#141413] shadow-[0_1px_3px_rgba(20,20,19,0.08)]"
                    : "text-[#5C5A55] hover:text-[#141413]"
                }`}
              >
                Create account
              </Link>
            </div>

            <div className="mb-5">
              <h2 className="text-2xl font-semibold tracking-tight text-[#141413]">
                {mode === "login" ? "Welcome back" : "Create your workspace"}
              </h2>
              <p className="mt-1 text-sm text-[#5C5A55]">
                {mode === "login"
                  ? "Sign in with your account or jump right in with instant demo access."
                  : "Set up a personal account with isolated projects, tasks, and sessions."}
              </p>
            </div>

            {signedOut && !error && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#CBE4DC] bg-[#EAF4F1] px-3.5 py-2.5 text-sm text-[#0F5C4D]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>You&apos;ve been signed out and your session was revoked.</span>
              </div>
            )}

            {reason === "expired" && !error && !signedOut && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FEF7DF] px-3.5 py-2.5 text-sm text-[#92400E]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Your previous session expired. Sign in again to continue.</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-4 space-y-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-3 text-sm text-[#9F1239]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
                {showOpenTabHint && (
                  <a
                    href={mode === "login" ? "/login" : "/register"}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#9F1239] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#881337]"
                  >
                    Open in standalone tab
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="fullName"
                      className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]"
                    >
                      Full name
                    </label>
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      required
                      autoComplete="name"
                      disabled={busy}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Priya Sharma"
                      className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#8E8B84] transition-colors focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="workspaceName"
                      className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]"
                    >
                      Workspace <span className="font-normal text-[#8E8B84]">(optional)</span>
                    </label>
                    <input
                      id="workspaceName"
                      name="workspaceName"
                      type="text"
                      disabled={busy}
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      placeholder="Acme Labs"
                      className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#8E8B84] transition-colors focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="email"
                    className="block text-xs font-semibold text-[#2E2D2A]"
                  >
                    Email address
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={fillDemoCredentials}
                      disabled={busy}
                      className="text-xs font-medium text-[#0F5C4D] hover:text-[#0B463B] hover:underline disabled:opacity-50"
                    >
                      Fill demo credentials
                    </button>
                  )}
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  disabled={busy}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#8E8B84] transition-colors focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={mode === "register" ? 8 : 1}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    disabled={busy}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === "register" ? "At least 8 characters" : "Enter your password"}
                    className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] py-2.5 pr-10 pl-3.5 text-sm text-[#141413] placeholder:text-[#8E8B84] transition-colors focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-[#6E6B64] hover:text-[#141413]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#0B463B] disabled:cursor-not-allowed disabled:opacity-65"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{statusLabel ?? "Please wait…"}</span>
                  </>
                ) : (
                  <>
                    <span>{mode === "login" ? "Sign in to workspace" : "Create account & enter"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#E7E5E0]" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#8E8B84]">
                or explore immediately
              </span>
              <div className="h-px flex-1 bg-[#E7E5E0]" />
            </div>

            <button
              type="button"
              onClick={handleDemoAccess}
              disabled={busy}
              data-testid="demo-access-button"
              className="group flex w-full items-center justify-between rounded-xl border border-[#CBE4DC] bg-[#F3F9F7] px-4 py-3 text-left transition-colors hover:border-[#0F5C4D]/50 hover:bg-[#EAF4F1] disabled:cursor-not-allowed disabled:opacity-65"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#0F5C4D] ring-1 ring-[#CBE4DC]">
                  {demoLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-[#0F5C4D]">
                    {demoLoading ? (statusLabel ?? "Launching demo…") : "Continue with Demo Access"}
                  </span>
                  <span className="block truncate font-mono text-[11px] text-[#4C6B63]">
                    demo@northstar.app · pre-loaded data
                  </span>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#0F5C4D] transition-transform group-hover:translate-x-0.5" />
            </button>

            <p className="mt-4 text-center text-xs text-[#6E6B64]">
              {mode === "login" ? (
                <>
                  New here?{" "}
                  <Link
                    href="/register"
                    className="font-semibold text-[#0F5C4D] hover:underline"
                  >
                    Create a free account
                  </Link>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <Link
                    href="/login"
                    className="font-semibold text-[#0F5C4D] hover:underline"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </p>
          </div>

          {/* Expandable live session & cookie check */}
          <div className="mt-4 rounded-2xl border border-[#E7E5E0] bg-white/80 px-4 py-2.5">
            <button
              type="button"
              onClick={toggleDiagnostics}
              className="flex w-full items-center justify-between text-xs font-medium text-[#5C5A55] hover:text-[#141413]"
            >
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0F5C4D]" />
                Connection &amp; cookie diagnostics
              </span>
              {diagOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {diagOpen && (
              <div className="mt-3 border-t border-[#E7E5E0] pt-3 text-xs">
                {diagLoading && !diag ? (
                  <div className="flex items-center gap-2 text-[#6E6B64]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Checking server auth configuration…
                  </div>
                ) : diag ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-[#F8F7F4] px-2.5 py-2">
                      <span className="block text-[10px] uppercase tracking-wider text-[#8E8B84]">
                        PostgreSQL
                      </span>
                      <span className="mt-0.5 block font-mono font-medium text-[#141413]">
                        {diag.dbOk ? `Online · ${diag.dbLatencyMs}ms` : "Offline"}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#F8F7F4] px-2.5 py-2">
                      <span className="block text-[10px] uppercase tracking-wider text-[#8E8B84]">
                        Protocol
                      </span>
                      <span className="mt-0.5 block font-mono font-medium uppercase text-[#141413]">
                        {diag.protocol} {inIframe ? "(iframe)" : "(direct)"}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#F8F7F4] px-2.5 py-2">
                      <span className="block text-[10px] uppercase tracking-wider text-[#8E8B84]">
                        Cookie Mode
                      </span>
                      <span className="mt-0.5 block font-mono font-medium text-[#141413]">
                        SameSite={diag.cookiePolicy.sameSite}
                        {diag.cookiePolicy.secure ? "; Secure" : ""}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#F8F7F4] px-2.5 py-2">
                      <span className="block text-[10px] uppercase tracking-wider text-[#8E8B84]">
                        Iframe Fallback
                      </span>
                      <span className="mt-0.5 block font-mono font-medium text-[#0F5C4D]">
                        {diag.cookiePolicy.partitioned ? "CHIPS + Bearer" : "Auto Bearer"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-[#9F1239]">Could not reach diagnostics endpoint.</p>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
