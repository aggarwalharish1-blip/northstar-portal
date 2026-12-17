"use client";

import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { Modal } from "@/components/workspace/modal";
import { apiFetch } from "@/lib/api-client";
import type { ProjectSummary } from "@/lib/workspace-data";

const COLORS = [
  { id: "emerald", label: "Emerald", swatch: "bg-[#0F5C4D]" },
  { id: "cobalt", label: "Cobalt", swatch: "bg-[#1D4ED8]" },
  { id: "amber", label: "Amber", swatch: "bg-[#B45309]" },
  { id: "rose", label: "Rose", swatch: "bg-[#BE123C]" },
  { id: "slate", label: "Slate", swatch: "bg-[#5C5A55]" },
] as const;

interface ProjectModalProps {
  open: boolean;
  project?: ProjectSummary | null;
  onClose: () => void;
  onSaved: (project: ProjectSummary, isEdit: boolean) => void;
}

export function ProjectModal({ open, project, onClose, onSaved }: ProjectModalProps) {
  const isEdit = Boolean(project);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit project" : "Create project"}
      description={
        isEdit
          ? "Update project details and status."
          : "Organize related tasks under a dedicated project."
      }
    >
      {open && (
        <ProjectModalForm
          key={project?.id ?? "new"}
          project={project ?? null}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}

function ProjectModalForm({
  project,
  onClose,
  onSaved,
}: {
  project: ProjectSummary | null;
  onClose: () => void;
  onSaved: (project: ProjectSummary, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(project);
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [status, setStatus] = useState(project?.status ?? "active");
  const [accentColor, setAccentColor] = useState(project?.accentColor ?? "emerald");
  const [dueDate, setDueDate] = useState(project?.dueDate ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const url = isEdit ? `/api/projects/${project!.id}` : "/api/projects";
      const method = isEdit ? "PATCH" : "POST";
      const res = await apiFetch(url, {
        method,
        body: JSON.stringify({
          name,
          description,
          status,
          accentColor,
          dueDate: dueDate || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to save project.");
        setSaving(false);
        return;
      }
      onSaved(data.project, isEdit);
      setSaving(false);
      onClose();
    } catch {
      setError("Network error while saving project.");
      setSaving(false);
    }
  }

  return (
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-sm text-[#9F1239]">
            {error}
          </p>
        )}

        <div>
          <label htmlFor="proj-name" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
            Project name
          </label>
          <input
            id="proj-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Q3 Onboarding Refresh"
            className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="proj-desc" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
            Description
          </label>
          <textarea
            id="proj-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What outcome is this project targeting?"
            className="w-full resize-none rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="proj-status" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
              Status
            </label>
            <select
              id="proj-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
            >
              <option value="planning">Planning</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label htmlFor="proj-due" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
              Target date
            </label>
            <input
              id="proj-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <span className="mb-2 block text-xs font-semibold text-[#2E2D2A]">Color marker</span>
          <div className="flex flex-wrap items-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setAccentColor(c.id)}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  accentColor === c.id
                    ? "border-[#141413] bg-[#F5F4F0] text-[#141413]"
                    : "border-[#E7E5E0] bg-white text-[#5C5A55] hover:bg-[#FAF9F7]"
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-full ${c.swatch}`} />
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#E7E5E0] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E7E5E0] bg-white px-4 py-2 text-sm font-medium text-[#4A4843] hover:bg-[#F5F4F0]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F5C4D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B463B] disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isEdit ? "Save changes" : "Create project"}</span>
          </button>
        </div>
      </form>
  );
}
