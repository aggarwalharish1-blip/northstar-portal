export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "NS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "No due date";
  const normalized = iso.length === 10 ? `${iso}T00:00:00Z` : iso;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Just now";
  const diffSec = Math.round((date.getTime() - Date.now()) / 1000);
  const absSec = Math.abs(diffSec);

  if (absSec < 45) return "Just now";
  const rtf = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
  if (absSec < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (absSec < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
  if (absSec < 604800) return rtf.format(Math.round(diffSec / 86400), "day");

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function isOverdue(dueDate: string | null | undefined, status: string): boolean {
  if (!dueDate || status === "done" || status === "completed") return false;
  const today = new Date().toISOString().slice(0, 10);
  return dueDate < today;
}

export function safeInternalRedirect(nextParam: string | null | undefined): string {
  if (!nextParam) return "/dashboard";
  const trimmed = nextParam.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/login") || trimmed.startsWith("/register")) {
    return "/dashboard";
  }
  return trimmed;
}

export const ACCENT_DOT: Record<string, string> = {
  emerald: "bg-[#0F5C4D]",
  cobalt: "bg-[#1D4ED8]",
  amber: "bg-[#B45309]",
  rose: "bg-[#BE123C]",
  slate: "bg-[#5C5A55]",
};

export const PROJECT_STATUS_META: Record<
  string,
  { label: string; badgeClass: string }
> = {
  active: {
    label: "Active",
    badgeClass: "bg-[#EAF4F1] text-[#0F5C4D] border border-[#CBE4DC]",
  },
  planning: {
    label: "Planning",
    badgeClass: "bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]",
  },
  completed: {
    label: "Completed",
    badgeClass: "bg-[#DBEAFE] text-[#1E40AF] border border-[#BFDBFE]",
  },
  archived: {
    label: "Archived",
    badgeClass: "bg-[#F1EFEA] text-[#5C5A55] border border-[#E7E5E0]",
  },
};

export const TASK_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  todo: {
    label: "To Do",
    badgeClass: "bg-[#F1EFEA] text-[#4A4843] border border-[#E2DFD8]",
  },
  in_progress: {
    label: "In Progress",
    badgeClass: "bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]",
  },
  done: {
    label: "Done",
    badgeClass: "bg-[#EAF4F1] text-[#0F5C4D] border border-[#CBE4DC]",
  },
};

export const TASK_PRIORITY_META: Record<string, { label: string; badgeClass: string }> = {
  low: {
    label: "Low",
    badgeClass: "text-[#5C5A55] bg-[#F5F4F0]",
  },
  medium: {
    label: "Medium",
    badgeClass: "text-[#92400E] bg-[#FEF7DF]",
  },
  high: {
    label: "High",
    badgeClass: "text-[#BE123C] bg-[#FFE4E6]",
  },
};
