"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { AuthProvider } from "@/components/workspace/auth-context";
import { apiFetch, clearFallbackToken } from "@/lib/api-client";
import type { PublicUser, VerifiedSession } from "@/lib/auth";
import { getInitials } from "@/lib/format";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/sessions", label: "Sessions", icon: ShieldCheck },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/projects": "Projects",
  "/tasks": "Tasks",
  "/sessions": "Sessions & Security",
  "/settings": "Settings",
};

interface WorkspaceShellProps {
  initialSession: VerifiedSession | null;
  children: React.ReactNode;
}

export function WorkspaceShell({ initialSession, children }: WorkspaceShellProps) {
  const pathname = usePathname();
  const [verified, setVerified] = useState<VerifiedSession | null>(initialSession);
  const [checking, setChecking] = useState<boolean>(!initialSession);
  const [signingOut, setSigningOut] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const fetchActiveSession = useCallback(async () => {
    try {
      const res = await apiFetch("/api/auth/me", { method: "GET" });
      if (!res.ok) {
        clearFallbackToken();
        setVerified(null);
        return false;
      }
      const data = await res.json();
      setVerified({
        user: data.user,
        session: data.session,
        transport: data.transport ?? data.session?.transport ?? "cookie",
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (initialSession) return;

    let cancelled = false;
    (async () => {
      const ok = await fetchActiveSession();
      if (cancelled) return;
      if (!ok) {
        const nextQuery =
          pathname && pathname !== "/dashboard"
            ? `?next=${encodeURIComponent(pathname)}`
            : "";
        window.location.replace(`/login${nextQuery}`);
      } else {
        setChecking(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialSession, fetchActiveSession, pathname]);

  const handleSignOut = useCallback(async () => {
    setSigningOut(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // still clear client state and exit
    } finally {
      clearFallbackToken();
      window.location.assign("/login?signedOut=1");
    }
  }, []);

  const handleSetUser = useCallback((nextUser: PublicUser) => {
    setVerified((prev) => (prev ? { ...prev, user: nextUser } : prev));
  }, []);

  const handleRefreshSession = useCallback(async () => {
    const ok = await fetchActiveSession();
    if (!ok) {
      window.location.replace("/login?reason=expired");
    }
  }, [fetchActiveSession]);

  if (checking || !verified) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F7F4] px-6 text-center">
        <BrandMark className="mb-4 h-11 w-11" />
        <div className="flex items-center gap-2 text-sm font-medium text-[#5C5A55]">
          <Loader2 className="h-4 w-4 animate-spin text-[#0F5C4D]" />
          <span>Verifying your workspace session…</span>
        </div>
      </div>
    );
  }

  const pageTitle = PAGE_TITLES[pathname] ?? "Workspace";

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-4 py-5">
      <div>
        <div className="mb-6 flex items-center justify-between px-1.5">
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
            <BrandMark className="h-8 w-8" />
            <div className="min-w-0 leading-tight">
              <span className="block truncate text-[15px] font-semibold tracking-tight text-[#141413]">
                Northstar
              </span>
              <span className="block truncate text-[11px] text-[#6E6B64]">
                {verified.user.workspaceName}
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-[#5C5A55] hover:bg-[#F1EFEA] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#EAF4F1] text-[#0F5C4D]"
                    : "text-[#5C5A55] hover:bg-[#F5F4F0] hover:text-[#141413]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-[#0F5C4D]" : "text-[#7A7770]"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-[#E7E5E0] pt-4">
        <div className="flex items-center gap-2.5 rounded-xl bg-[#F8F7F4] p-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0F5C4D] text-xs font-semibold text-white">
            {getInitials(verified.user.fullName)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-xs font-semibold text-[#141413]">
                {verified.user.fullName}
              </p>
              {verified.user.isDemo && (
                <span className="shrink-0 rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#92400E]">
                  Demo
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-[#6E6B64]">{verified.user.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          data-testid="sign-out-button"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E7E5E0] bg-white px-3 py-2 text-xs font-semibold text-[#4A4843] transition-colors hover:border-[#D4D0C7] hover:bg-[#F5F4F0] hover:text-[#141413] disabled:opacity-60 whitespace-nowrap"
        >
          {signingOut ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <LogOut className="h-3.5 w-3.5" />
          )}
          <span>{signingOut ? "Signing out…" : "Sign out"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <AuthProvider
      value={{
        user: verified.user,
        session: verified.session,
        transport: verified.transport,
        setUser: handleSetUser,
        signOut: handleSignOut,
        refreshSession: handleRefreshSession,
      }}
    >
      <div className="flex min-h-screen w-full bg-[#F8F7F4]">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-[#E7E5E0] lg:block">
          {sidebarContent}
        </aside>

        {/* Mobile sidebar drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="relative z-10 h-full w-68 max-w-[82vw] border-r border-[#E7E5E0] shadow-xl">
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main area */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#E7E5E0] bg-[#F8F7F4]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E7E5E0] bg-white text-[#4A4843] hover:bg-[#F1EFEA] lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <h1 className="truncate text-lg font-semibold tracking-tight text-[#141413]">
                {pageTitle}
              </h1>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                href="/sessions"
                className="hidden items-center gap-1.5 rounded-full border border-[#CBE4DC] bg-[#EAF4F1] px-3 py-1.5 text-xs font-medium text-[#0F5C4D] transition-colors hover:bg-[#DCEEE8] sm:inline-flex whitespace-nowrap shrink-0"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#0F5C4D]" />
                <span>
                  {verified.transport === "cookie" ? "Cookie session" : "Iframe-safe session"}
                </span>
              </Link>

              <Link
                href="/tasks?new=1"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5C4D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0B463B] whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New task</span>
              </Link>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>
      </div>
    </AuthProvider>
  );
}
