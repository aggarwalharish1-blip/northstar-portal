"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckSquare,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { TaskModal } from "@/components/workspace/task-modal";
import { apiFetch } from "@/lib/api-client";
import {
  ACCENT_DOT,
  formatShortDate,
  isOverdue,
  TASK_PRIORITY_META,
} from "@/lib/format";
import type { ProjectSummary, TaskItem } from "@/lib/workspace-data";

interface TasksViewProps {
  initialTasks: TaskItem[] | null;
  initialProjects: ProjectSummary[] | null;
  defaultProjectFilter?: string;
  defaultStatusFilter?: string;
  openNewOnMount?: boolean;
}

export function TasksView({
  initialTasks,
  initialProjects,
  defaultProjectFilter = "all",
  defaultStatusFilter = "all",
  openNewOnMount = false,
}: TasksViewProps) {
  const router = useRouter();
  const [tasks, setTasks] = useState<TaskItem[]>(initialTasks ?? []);
  const [projects, setProjects] = useState<ProjectSummary[]>(initialProjects ?? []);
  const [loading, setLoading] = useState(initialTasks === null);

  const [statusFilter, setStatusFilter] = useState(defaultStatusFilter);
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [projectFilter, setProjectFilter] = useState(defaultProjectFilter);
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(openNewOnMount);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (initialTasks !== null && initialProjects !== null) return;
    let cancelled = false;
    (async () => {
      try {
        const [tasksRes, projectsRes] = await Promise.all([
          apiFetch("/api/tasks"),
          apiFetch("/api/projects"),
        ]);
        if (cancelled) return;
        if (tasksRes.ok) {
          const d = await tasksRes.json();
          setTasks(d.tasks ?? []);
        }
        if (projectsRes.ok) {
          const d = await projectsRes.json();
          setProjects(d.projects ?? []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialTasks, initialProjects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (projectFilter !== "all" && (t.projectId ?? "none") !== projectFilter) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [tasks, statusFilter, priorityFilter, projectFilter, search]);

  async function updateTaskStatus(task: TaskItem, nextStatus: string) {
    setBusyId(task.id);
    try {
      const res = await apiFetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.task) {
          setTasks((prev) => prev.map((t) => (t.id === task.id ? data.task : t)));
        }
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(task: TaskItem) {
    setBusyId(task.id);
    try {
      const res = await apiFetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      if (res.ok) {
        setTasks((prev) => prev.filter((t) => t.id !== task.id));
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#141413]">Tasks</h2>
          <p className="text-sm text-[#5C5A55]">
            {tasks.filter((t) => t.status !== "done").length} open ·{" "}
            {tasks.filter((t) => t.status === "done").length} completed
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F5C4D] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#0B463B] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add task
        </button>
      </div>

      {/* Filter bar */}
      <div className="grid gap-3 rounded-2xl border border-[#E7E5E0] bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8E8B84]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks…"
            className="w-full rounded-xl border border-[#E7E5E0] bg-[#FAF9F7] py-2 pr-3 pl-9 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#E7E5E0] bg-[#FAF9F7] px-3 py-2 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
        >
          <option value="all">All statuses</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="done">Done</option>
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-xl border border-[#E7E5E0] bg-[#FAF9F7] px-3 py-2 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
        >
          <option value="all">All priorities</option>
          <option value="high">High priority</option>
          <option value="medium">Medium priority</option>
          <option value="low">Low priority</option>
        </select>

        <select
          aria-label="Filter by project"
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="rounded-xl border border-[#E7E5E0] bg-[#FAF9F7] px-3 py-2 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
        >
          <option value="all">All projects</option>
          <option value="none">No project</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Task list */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-16 animate-pulse rounded-2xl bg-[#ECEAE4]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#DFDCD4] bg-white px-6 py-16 text-center">
          <CheckSquare className="mx-auto mb-3 h-8 w-8 text-[#8E8B84]" />
          <p className="text-sm font-semibold text-[#141413]">No tasks found</p>
          <p className="mt-1 text-xs text-[#6E6B64]">
            {tasks.length === 0
              ? "Add your first task to get started."
              : "Adjust your filters to see other tasks."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-[#E7E5E0] bg-white">
          <ul className="divide-y divide-[#EFECE6]">
            {filtered.map((task) => {
              const done = task.status === "done";
              const prio = TASK_PRIORITY_META[task.priority] ?? TASK_PRIORITY_META.medium;
              const overdue = isOverdue(task.dueDate, task.status);
              const isBusy = busyId === task.id;
              return (
                <li
                  key={task.id}
                  className="flex flex-col justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[#FAF9F7] sm:flex-row sm:items-center sm:px-5"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => updateTaskStatus(task, done ? "todo" : "done")}
                      aria-label={done ? `Reopen ${task.title}` : `Complete ${task.title}`}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        done
                          ? "border-[#0F5C4D] bg-[#0F5C4D] text-white"
                          : "border-[#CFCBC2] bg-white hover:border-[#0F5C4D]"
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : done ? (
                        <Check className="h-3 w-3" strokeWidth={3} />
                      ) : null}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          done ? "text-[#8E8B84] line-through" : "text-[#141413]"
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.notes && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-[#6E6B64]">{task.notes}</p>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#6E6B64]">
                        {task.projectName && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#F1EFEA] px-2 py-0.5 text-[#3F3E3A]">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                ACCENT_DOT[task.projectAccent ?? "emerald"]
                              }`}
                            />
                            {task.projectName}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${prio.badgeClass}`}
                        >
                          {prio.label}
                        </span>
                        {task.dueDate && (
                          <span className={overdue ? "font-semibold text-[#BE123C]" : ""}>
                            {overdue ? "Overdue · " : "Due "}
                            {formatShortDate(task.dueDate)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pl-8 sm:pl-0 shrink-0">
                    <select
                      aria-label={`Change status for ${task.title}`}
                      value={task.status}
                      disabled={isBusy}
                      onChange={(e) => updateTaskStatus(task, e.target.value)}
                      className="rounded-lg border border-[#E2DFD8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#2E2D2A] focus:border-[#0F5C4D] focus:outline-none"
                    >
                      <option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option>
                      <option value="done">Done</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(task);
                        setModalOpen(true);
                      }}
                      aria-label={`Edit ${task.title}`}
                      className="rounded-lg p-1.5 text-[#5C5A55] hover:bg-[#EFECE6] hover:text-[#141413]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(task)}
                      disabled={isBusy}
                      aria-label={`Delete ${task.title}`}
                      className="rounded-lg p-1.5 text-[#5C5A55] hover:bg-[#FFF1F2] hover:text-[#BE123C] disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <TaskModal
        open={modalOpen}
        task={editing}
        projects={projects}
        defaultProjectId={
          projectFilter !== "all" && projectFilter !== "none" ? projectFilter : undefined
        }
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
          if (openNewOnMount) {
            router.replace("/tasks");
          }
        }}
        onSaved={(saved, isEdit) => {
          setTasks((prev) =>
            isEdit ? prev.map((t) => (t.id === saved.id ? saved : t)) : [saved, ...prev]
          );
        }}
      />
    </div>
  );
}
