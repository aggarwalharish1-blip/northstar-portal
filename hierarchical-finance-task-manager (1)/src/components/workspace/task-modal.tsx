"use client";

import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { Modal } from "@/components/workspace/modal";
import { apiFetch } from "@/lib/api-client";
import type { ProjectSummary, TaskItem } from "@/lib/workspace-data";

interface TaskModalProps {
  open: boolean;
  task?: TaskItem | null;
  projects: Pick<ProjectSummary, "id" | "name">[];
  defaultProjectId?: string;
  onClose: () => void;
  onSaved: (task: TaskItem, isEdit: boolean) => void;
}

export function TaskModal({
  open,
  task,
  projects,
  defaultProjectId,
  onClose,
  onSaved,
}: TaskModalProps) {
  const isEdit = Boolean(task);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit task" : "Create task"}
      description={
        isEdit
          ? "Update task details or reassign its project."
          : "Add a new action item to your workspace."
      }
    >
      {open && (
        <TaskModalForm
          key={`${task?.id ?? "new"}-${defaultProjectId ?? ""}`}
          task={task ?? null}
          projects={projects}
          defaultProjectId={defaultProjectId}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}

function TaskModalForm({
  task,
  projects,
  defaultProjectId,
  onClose,
  onSaved,
}: {
  task: TaskItem | null;
  projects: Pick<ProjectSummary, "id" | "name">[];
  defaultProjectId?: string;
  onClose: () => void;
  onSaved: (task: TaskItem, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(task);
  const [title, setTitle] = useState(task?.title ?? "");
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [projectId, setProjectId] = useState(task?.projectId ?? defaultProjectId ?? "");
  const [status, setStatus] = useState(task?.status ?? "todo");
  const [priority, setPriority] = useState(task?.priority ?? "medium");
  const [dueDate, setDueDate] = useState(task?.dueDate ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const url = isEdit ? `/api/tasks/${task!.id}` : "/api/tasks";
      const method = isEdit ? "PATCH" : "POST";
      const res = await apiFetch(url, {
        method,
        body: JSON.stringify({
          title,
          notes,
          projectId: projectId || null,
          status,
          priority,
          dueDate: dueDate || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to save task.");
        setSaving(false);
        return;
      }
      onSaved(data.task, isEdit);
      setSaving(false);
      onClose();
    } catch {
      setError("Network error while saving task.");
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
          <label htmlFor="task-title" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
            Task title
          </label>
          <input
            id="task-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Confirm production session expiration"
            className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="task-notes" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
            Notes
          </label>
          <textarea
            id="task-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional context or checklist details…"
            className="w-full resize-none rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="task-project" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
              Project
            </label>
            <select
              id="task-project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
            >
              <option value="">No project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="task-due" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
              Due date
            </label>
            <input
              id="task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="task-status" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
              Status
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="done">Done</option>
            </select>
          </div>
          <div>
            <label htmlFor="task-priority" className="mb-1.5 block text-xs font-semibold text-[#2E2D2A]">
              Priority
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full rounded-xl border border-[#E2DFD8] bg-[#FAF9F7] px-3 py-2.5 text-sm focus:border-[#0F5C4D] focus:bg-white focus:outline-none"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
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
            <span>{isEdit ? "Save changes" : "Add task"}</span>
          </button>
        </div>
      </form>
  );
}
