"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { ProjectModal } from "@/components/workspace/project-modal";
import { apiFetch } from "@/lib/api-client";
import { ACCENT_DOT, formatShortDate, PROJECT_STATUS_META } from "@/lib/format";
import type { ProjectSummary } from "@/lib/workspace-data";

const STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "planning", label: "Planning" },
  { id: "completed", label: "Completed" },
  { id: "archived", label: "Archived" },
] as const;

interface ProjectsViewProps {
  initialProjects: ProjectSummary[] | null;
}

export function ProjectsView({ initialProjects }: ProjectsViewProps) {
  const [projects, setProjects] = useState<ProjectSummary[]>(initialProjects ?? []);
  const [loading, setLoading] = useState(initialProjects === null);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectSummary | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (initialProjects !== null) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch("/api/projects");
        if (!cancelled && res.ok) {
          const data = await res.json();
          setProjects(data.projects ?? []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialProjects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [projects, statusFilter, search]);

  async function handleDelete(project: ProjectSummary) {
    setDeletingId(project.id);
    try {
      const res = await apiFetch(`/api/projects/${project.id}`, { method: "DELETE" });
      if (res.ok) {
        setProjects((prev) => prev.filter((p) => p.id !== project.id));
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#141413]">Projects</h2>
          <p className="text-sm text-[#5C5A55]">
            Create, organize, and track progress across your workspace initiatives.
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
          New project
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#141413] text-white"
                    : "border border-[#E7E5E0] bg-white text-[#5C5A55] hover:bg-[#F1EFEA]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8E8B84]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects…"
            className="w-full rounded-xl border border-[#E7E5E0] bg-white py-2 pr-3 pl-9 text-sm text-[#141413] placeholder:text-[#8E8B84] focus:border-[#0F5C4D] focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-52 animate-pulse rounded-3xl bg-[#ECEAE4]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#DFDCD4] bg-white px-6 py-16 text-center">
          <FolderKanban className="mx-auto mb-3 h-8 w-8 text-[#8E8B84]" />
          <p className="text-sm font-semibold text-[#141413]">No matching projects</p>
          <p className="mt-1 text-xs text-[#6E6B64]">
            {projects.length === 0
              ? "Start by creating your first project."
              : "Try clearing your search or choosing a different status tab."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => {
            const statusMeta =
              PROJECT_STATUS_META[project.status] ?? PROJECT_STATUS_META.active;
            const dotClass = ACCENT_DOT[project.accentColor] ?? ACCENT_DOT.emerald;
            return (
              <article
                key={project.id}
                className="flex flex-col justify-between rounded-3xl border border-[#E7E5E0] bg-white p-5 transition-colors hover:border-[#CFCBC2]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`} />
                      <h3 className="truncate text-base font-semibold text-[#141413]">
                        {project.name}
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  <p className="mt-2.5 line-clamp-3 min-h-[3.2rem] text-xs leading-relaxed text-[#5C5A55]">
                    {project.description || "No description provided."}
                  </p>
                </div>

                <div className="mt-5 space-y-3">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-mono text-[#6E6B64] tabular-nums">
                        {project.completedTasks} of {project.totalTasks} tasks done
                      </span>
                      <span className="font-mono font-semibold text-[#141413] tabular-nums">
                        {project.progress}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE6]">
                      <div
                        className="h-full rounded-full bg-[#0F5C4D] transition-all"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#EFECE6] pt-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#6E6B64]">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatShortDate(project.dueDate)}
                    </span>

                    <div className="flex items-center gap-1">
                      <Link
                        href={`/tasks?project=${project.id}`}
                        aria-label={`Open tasks for ${project.name}`}
                        className="rounded-lg p-1.5 text-[#5C5A55] hover:bg-[#EAF4F1] hover:text-[#0F5C4D]"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(project);
                          setModalOpen(true);
                        }}
                        aria-label={`Edit ${project.name}`}
                        className="rounded-lg p-1.5 text-[#5C5A55] hover:bg-[#F1EFEA] hover:text-[#141413]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(project)}
                        disabled={deletingId === project.id}
                        aria-label={`Delete ${project.name}`}
                        className="rounded-lg p-1.5 text-[#5C5A55] hover:bg-[#FFF1F2] hover:text-[#BE123C] disabled:opacity-50"
                      >
                        {deletingId === project.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ProjectModal
        open={modalOpen}
        project={editing}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSaved={(saved, isEdit) => {
          setProjects((prev) =>
            isEdit ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev]
          );
        }}
      />
    </div>
  );
}
