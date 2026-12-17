"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  RotateCcw,
  Save,
  User,
} from "lucide-react";
import { useAuth } from "@/components/workspace/auth-context";
import { apiFetch } from "@/lib/api-client";

export function SettingsView() {
  const { user, setUser, signOut } = useAuth();

  const [fullName, setFullName] = useState(user.fullName);
  const [workspaceName, setWorkspaceName] = useState(user.workspaceName);
  const [jobTitle, setJobTitle] = useState(user.jobTitle);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [resetting, setResetting] = useState(false);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await apiFetch("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ fullName, workspaceName, jobTitle }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProfileMsg({ type: "err", text: data.error ?? "Failed to update profile." });
        return;
      }
      setUser(data.user);
      setProfileMsg({ type: "ok", text: "Profile updated and saved to PostgreSQL." });
    } catch {
      setProfileMsg({ type: "err", text: "Network error while saving profile." });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPw(true);
    setPwMsg(null);
    try {
      const res = await apiFetch("/api/profile/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPwMsg({ type: "err", text: data.error ?? "Failed to update password." });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setPwMsg({ type: "ok", text: "Your password has been updated." });
    } catch {
      setPwMsg({ type: "err", text: "Network error while changing password." });
    } finally {
      setSavingPw(false);
    }
  }

  async function handleResetDemo() {
    setResetting(true);
    setResetMsg(null);
    try {
      const res = await apiFetch("/api/demo/reset", { method: "POST" });
      if (res.ok) {
        setResetMsg("Demo projects and tasks were restored to their initial defaults.");
      }
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-[#141413]">Account settings</h2>
        <p className="text-sm text-[#5C5A55]">
          Manage your profile details, workspace label, and password security.
        </p>
      </div>

      {/* Profile card */}
      <section className="rounded-3xl border border-[#E7E5E0] bg-white p-6">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF4F1] text-[#0F5C4D]">
            <User className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-[#141413]">Profile &amp; workspace</h3>
            <p className="text-xs text-[#6E6B64]">Signed in as {user.email}</p>
          </div>
        </div>

        {profileMsg && (
          <div
            className={`mb-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
              profileMsg.type === "ok"
                ? "border-[#CBE4DC] bg-[#EAF4F1] text-[#0F5C4D]"
                : "border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]"
            }`}
          >
            {profileMsg.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{profileMsg.text}</span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-name" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
                Full name
              </label>
              <input
                id="set-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="set-role" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
                Role title
              </label>
              <input
                id="set-role"
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="set-ws" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
              Workspace name
            </label>
            <input
              id="set-ws"
              type="text"
              required
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B463B] disabled:opacity-60"
            >
              {savingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save profile
            </button>
          </div>
        </form>
      </section>

      {/* Password card */}
      <section className="rounded-3xl border border-[#E7E5E0] bg-white p-6">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F1EFEA] text-[#141413]">
            <Lock className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-[#141413]">Password</h3>
            <p className="text-xs text-[#6E6B64]">
              Stored with per-user salted <code className="font-mono">scrypt</code> hashing
            </p>
          </div>
        </div>

        {user.isDemo ? (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 sm:flex-row sm:items-center">
            <p className="text-xs leading-relaxed text-[#92400E]">
              Password changes are locked on the shared demo account so instant demo access stays
              available. Sign out and create your own account to set a private password.
            </p>
            <button
              type="button"
              onClick={signOut}
              className="shrink-0 rounded-xl bg-[#92400E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#78350F] whitespace-nowrap"
            >
              Switch to signup
            </button>
          </div>
        ) : (
          <form onSubmit={handleChangePassword} className="space-y-4">
            {pwMsg && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${
                  pwMsg.type === "ok"
                    ? "border-[#CBE4DC] bg-[#EAF4F1] text-[#0F5C4D]"
                    : "border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]"
                }`}
              >
                {pwMsg.type === "ok" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{pwMsg.text}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pw-current"
                  className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]"
                >
                  Current password
                </label>
                <input
                  id="pw-current"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="pw-new" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
                  New password
                </label>
                <input
                  id="pw-new"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingPw}
                className="inline-flex items-center gap-2 rounded-xl bg-[#141413] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2E2D2A] disabled:opacity-60"
              >
                {savingPw && <Loader2 className="h-4 w-4 animate-spin" />}
                Update password
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Demo reset */}
      {user.isDemo && (
        <section className="rounded-3xl border border-[#E7E5E0] bg-white p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-semibold text-[#141413]">Reset demo workspace</h3>
              <p className="mt-0.5 text-xs text-[#6E6B64]">
                Restore the original 4 sample projects and 9 tasks without signing you out.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={resetting}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-4 py-2 text-xs font-semibold text-[#141413] hover:bg-[#F1EFEA] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {resetting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" />
              )}
              Reset demo data
            </button>
          </div>
          {resetMsg && (
            <p className="mt-3 text-xs font-medium text-[#0F5C4D]">{resetMsg}</p>
          )}
        </section>
      )}
    </div>
  );
}
