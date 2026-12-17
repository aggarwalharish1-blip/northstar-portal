"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  FolderKanban,
  KeyRound,
  ListTodo,
  Loader2,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/workspace/auth-context";
import { ProjectModal } from "@/components/workspace/project-modal";
import { TaskModal } from "@/components/workspace/task-modal";
import { apiFetch } from "@/lib/api-client";
import {
  ACCENT_DOT,
  formatDateTime,
  formatRelativeTime,
  formatShortDate,
  isOverdue,
  PROJECT_STATUS_META,
  TASK_PRIORITY_META,
} from "@/lib/format";
import type { DashboardPayload, TaskItem } from "@/lib/workspace-data";

interface DashboardViewProps {
  initialData: DashboardPayload | null;
}

export function DashboardView({ initialData }: DashboardViewProps) {
  const { user, session, transport, signOut } = useAuth();
  const [data, setData] = useState<DashboardPayload | null>(initialData);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [resettingDemo, setResettingDemo] = useState(false);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiFetch("/api/dashboard");
      if (!res.ok) {
        setError("Unable to load workspace overview.");
        setLoading(false);
        return;
      }
      const payload: DashboardPayload = await res.json();
      setData(payload);
      setError(null);
    } catch {
      setError("Network error while loading dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialData) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch("/api/dashboard");
        if (cancelled) return;
        if (!res.ok) {
          setError("Unable to load workspace overview.");
        } else {
          setData(await res.json());
          setError(null);
        }
      } catch {
        if (!cancelled) setError("Network error while loading dashboard.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialData]);

  async function toggleTask(task: TaskItem) {
    setTogglingId(task.id);
    const nextStatus = task.status === "done" ? "todo" : "done";
    try {
      const res = await apiFetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await loadDashboard();
      }
    } finally {
      setTogglingId(null);
    }
  }

  async function handleResetDemo() {
    setResettingDemo(true);
    try {
      const res = await apiFetch("/api/demo/reset", { method: "POST" });
      if (res.ok) {
        await loadDashboard();
      }
    } finally {
      setResettingDemo(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-24 animate-pulse rounded-3xl bg-[#ECEAE4]" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-[#ECEAE4]" />
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-3xl border border-[#FECDD3] bg-[#FFF1F2] p-6 text-sm text-[#9F1239]">
        {error}
      </div>
    );
  }

  const stats = data?.stats ?? {
    activeProjects: 0,
    totalProjects: 0,
    openTasks: 0,
    completedTasks: 0,
    activeSessions: 1,
  };
  const projectList = data?.projects ?? [];
  const focusTasks = data?.focusTasks ?? [];
  const activities = data?.activities ?? [];
  const firstName = user.fullName.split(/\s+/)[0] || user.fullName;

  return (
    <div className="space-y-6">
      {/* Greeting row */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0F5C4D]">
            {user.workspaceName}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#141413] sm:text-3xl">
            Welcome back, {firstName}
          </h2>
          <p className="mt-1 text-sm text-[#5C5A55]">
            Your session is active and verified via{" "}
            <span className="font-medium text-[#141413]">
              {transport === "cookie" ? "HttpOnly PostgreSQL cookie" : "iframe-safe Bearer token"}
            </span>
            . Here&apos;s what needs attention today.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setProjectModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DFD8] bg-white px-3.5 py-2 text-xs font-semibold text-[#2E2D2A] shadow-2xs transition-colors hover:bg-[#F5F4F0] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            New project
          </button>
          <button
            type="button"
            onClick={() => setTaskModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2E2D2A] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Add task
          </button>
        </div>
      </section>

      {/* Demo mode banner */}
      {user.isDemo && (
        <section className="flex flex-col justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="text-sm">
              <p className="font-semibold text-[#78350F]">
                You&apos;re exploring the Instant Demo workspace
              </p>
              <p className="text-xs text-[#92400E]">
                All changes persist in PostgreSQL during your visit. Reset sample data anytime or
                sign out to create your own personal account.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 pl-11 sm:pl-0">
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={resettingDemo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FCD34D] bg-white px-3 py-1.5 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] disabled:opacity-60 whitespace-nowrap"
            >
              {resettingDemo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" />
              )}
              Reset sample data
            </button>
            <button
              type="button"
              onClick={signOut}
              className="rounded-xl bg-[#92400E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#78350F] whitespace-nowrap"
            >
              Create own account
            </button>
          </div>
        </section>
      )}

      {/* KPI cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/projects"
          className="group rounded-2xl border border-[#E7E5E0] bg-white p-5 transition-colors hover:border-[#0F5C4D]/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5C5A55]">Active projects</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF4F1] text-[#0F5C4D]">
              <FolderKanban className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-[#141413] tabular-nums">
            {stats.activeProjects}
          </p>
          <p className="mt-1 text-xs text-[#6E6B64]">
            of {stats.totalProjects} total in workspace
          </p>
        </Link>

        <Link
          href="/tasks"
          className="group rounded-2xl border border-[#E7E5E0] bg-white p-5 transition-colors hover:border-[#0F5C4D]/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5C5A55]">Open tasks</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#B45309]">
              <ListTodo className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-[#141413] tabular-nums">
            {stats.openTasks}
          </p>
          <p className="mt-1 text-xs text-[#6E6B64]">Ready to focus on</p>
        </Link>

        <Link
          href="/tasks?status=done"
          className="group rounded-2xl border border-[#E7E5E0] bg-white p-5 transition-colors hover:border-[#0F5C4D]/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5C5A55]">Completed tasks</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#DBEAFE] text-[#1D4ED8]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-[#141413] tabular-nums">
            {stats.completedTasks}
          </p>
          <p className="mt-1 text-xs text-[#6E6B64]">
            {stats.openTasks + stats.completedTasks > 0
              ? `${Math.round(
                  (stats.completedTasks / (stats.openTasks + stats.completedTasks)) * 100
                )}% completion rate`
              : "No tasks yet"}
          </p>
        </Link>

        <Link
          href="/sessions"
          className="group rounded-2xl border border-[#E7E5E0] bg-white p-5 transition-colors hover:border-[#0F5C4D]/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#5C5A55]">Active sessions</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F1EFEA] text-[#141413]">
              <KeyRound className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-[#141413] tabular-nums">
            {stats.activeSessions}
          </p>
          <p className="mt-1 text-xs text-[#0F5C4D]">Verified in PostgreSQL</p>
        </Link>
      </section>

      {/* Main 2-column content */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Projects grid */}
          <section className="rounded-3xl border border-[#E7E5E0] bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[#141413]">Recent projects</h3>
                <p className="text-xs text-[#6E6B64]">Progress updates automatically from tasks</p>
              </div>
              <Link
                href="/projects"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F5C4D] hover:underline whitespace-nowrap"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {projectList.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DFDCD4] bg-[#FAF9F7] px-6 py-10 text-center">
                <p className="text-sm font-medium text-[#2E2D2A]">No projects yet</p>
                <p className="mt-1 text-xs text-[#6E6B64]">
                  Create your first project to organize work and track completion.
                </p>
                <button
                  type="button"
                  onClick={() => setProjectModalOpen(true)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0F5C4D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B463B]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create project
                </button>
              </div>
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2">
                {projectList.map((proj) => {
                  const statusMeta =
                    PROJECT_STATUS_META[proj.status] ?? PROJECT_STATUS_META.active;
                  const dotClass = ACCENT_DOT[proj.accentColor] ?? ACCENT_DOT.emerald;
                  return (
                    <Link
                      key={proj.id}
                      href={`/tasks?project=${proj.id}`}
                      className="group flex flex-col justify-between rounded-2xl border border-[#ECEAE4] bg-[#FAF9F7] p-4 transition-colors hover:border-[#0F5C4D]/35 hover:bg-white"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`} />
                            <h4 className="truncate text-sm font-semibold text-[#141413] group-hover:text-[#0F5C4D]">
                              {proj.name}
                            </h4>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#5C5A55]">
                          {proj.description || "No description added yet."}
                        </p>
                      </div>

                      <div className="mt-4 space-y-2">
                        <div className="flex items-center justify-between text-[11px] text-[#6E6B64]">
                          <span className="font-mono tabular-nums">
                            {proj.completedTasks}/{proj.totalTasks} tasks
                          </span>
                          <span className="font-mono font-semibold text-[#141413] tabular-nums">
                            {proj.progress}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E7E5E0]">
                          <div
                            className="h-full rounded-full bg-[#0F5C4D] transition-all"
                            style={{ width: `${proj.progress}%` }}
                          />
                        </div>
                        <div className="flex items-center gap-1 pt-0.5 text-[11px] text-[#6E6B64]">
                          <Calendar className="h-3 w-3" />
                          <span>Due {formatShortDate(proj.dueDate)}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* Focus tasks */}
          <section className="rounded-3xl border border-[#E7E5E0] bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[#141413]">Focus tasks</h3>
                <p className="text-xs text-[#6E6B64]">Click a checkbox to mark complete instantly</p>
              </div>
              <Link
                href="/tasks"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F5C4D] hover:underline whitespace-nowrap"
              >
                All tasks
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {focusTasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#DFDCD4] bg-[#FAF9F7] px-6 py-8 text-center text-xs text-[#6E6B64]">
                No tasks yet. Add your first task using the button above.
              </div>
            ) : (
              <ul className="divide-y divide-[#EFECE6]">
                {focusTasks.map((task) => {
                  const done = task.status === "done";
                  const prio = TASK_PRIORITY_META[task.priority] ?? TASK_PRIORITY_META.medium;
                  const overdue = isOverdue(task.dueDate, task.status);
                  return (
                    <li
                      key={task.id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleTask(task)}
                          disabled={togglingId === task.id}
                          aria-label={done ? `Reopen ${task.title}` : `Complete ${task.title}`}
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            done
                              ? "border-[#0F5C4D] bg-[#0F5C4D] text-white"
                              : "border-[#CFCBC2] bg-white hover:border-[#0F5C4D]"
                          }`}
                        >
                          {togglingId === task.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : done ? (
                            <Check className="h-3 w-3" strokeWidth={3} />
                          ) : null}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-medium ${
                              done ? "text-[#8E8B84] line-through" : "text-[#141413]"
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#6E6B64]">
                            {task.projectName && (
                              <span className="inline-flex items-center gap-1">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    ACCENT_DOT[task.projectAccent ?? "emerald"]
                                  }`}
                                />
                                {task.projectName}
                              </span>
                            )}
                            {task.dueDate && (
                              <span className={overdue ? "font-medium text-[#BE123C]" : ""}>
                                {overdue ? "Overdue · " : ""}
                                {formatShortDate(task.dueDate)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${prio.badgeClass}`}
                      >
                        {prio.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right rail */}
        <div className="space-y-6 lg:col-span-4">
          {/* Session health card */}
          <section className="rounded-3xl border border-[#CBE4DC] bg-[#F3F9F7] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#0F5C4D]" />
                <h3 className="text-sm font-semibold text-[#0F5C4D]">Session health</h3>
              </div>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#0F5C4D] ring-1 ring-[#CBE4DC]">
                Verified
              </span>
            </div>

            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4C6B63]">Transport</dt>
                <dd className="font-mono font-medium text-[#0E241E]">
                  {transport === "cookie" ? "HttpOnly cookie" : "Bearer fallback"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4C6B63]">Auth method</dt>
                <dd className="font-mono font-medium capitalize text-[#0E241E]">
                  {session.authMethod}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4C6B63]">Session ID</dt>
                <dd className="font-mono text-[#0E241E]">{session.id.slice(0, 8)}…</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#4C6B63]">Expires</dt>
                <dd className="font-mono text-[#0E241E]">{formatDateTime(session.expiresAt)}</dd>
              </div>
            </dl>

            <Link
              href="/sessions"
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-[#0F5C4D] ring-1 ring-[#CBE4DC] transition-colors hover:bg-[#EAF4F1]"
            >
              Inspect &amp; manage sessions
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>

          {/* Activity timeline */}
          <section className="rounded-3xl border border-[#E7E5E0] bg-white p-5">
            <div className="mb-4 flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#5C5A55]" />
              <h3 className="text-sm font-semibold text-[#141413]">Recent activity</h3>
            </div>

            {activities.length === 0 ? (
              <p className="text-xs text-[#6E6B64]">No recorded activity yet.</p>
            ) : (
              <ul className="space-y-3.5">
                {activities.slice(0, 7).map((item) => (
                  <li key={item.id} className="flex items-start gap-2.5 text-xs">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F5C4D]/70" />
                    <div className="min-w-0">
                      <p className="leading-snug text-[#2E2D2A]">{item.summary}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-[#8E8B84]">
                        {formatRelativeTime(item.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <ProjectModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        onSaved={() => loadDashboard()}
      />

      <TaskModal
        open={taskModalOpen}
        projects={projectList}
        onClose={() => setTaskModalOpen(false)}
        onSaved={() => loadDashboard()}
      />
    </div>
  );
}
