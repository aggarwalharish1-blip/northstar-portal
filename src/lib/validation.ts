import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(200),
  password: z.string().min(1, "Please enter your password.").max(200),
});

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Full name is too long."),
  email: z.string().trim().email("Please enter a valid email address.").max(200),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(200, "Password is too long."),
  workspaceName: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters.")
    .max(80, "Workspace name is too long.")
    .optional()
    .or(z.literal("")),
});

export const PROJECT_STATUSES = ["planning", "active", "completed", "archived"] as const;
export const PROJECT_COLORS = ["emerald", "amber", "cobalt", "rose", "slate"] as const;
export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export const TASK_PRIORITIES = ["low", "medium", "high"] as const;

const optionalDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format.")
  .nullable()
  .optional()
  .or(z.literal(""));

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Project name is required.").max(120),
  description: z.string().trim().max(1000).optional().default(""),
  status: z.enum(PROJECT_STATUSES).optional().default("active"),
  accentColor: z.enum(PROJECT_COLORS).optional().default("emerald"),
  dueDate: optionalDateSchema,
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2, "Project name is required.").max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  accentColor: z.enum(PROJECT_COLORS).optional(),
  dueDate: optionalDateSchema,
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(2, "Task title is required.").max(200),
  notes: z.string().trim().max(2000).optional().default(""),
  projectId: z.string().uuid("Invalid project.").nullable().optional().or(z.literal("")),
  status: z.enum(TASK_STATUSES).optional().default("todo"),
  priority: z.enum(TASK_PRIORITIES).optional().default("medium"),
  dueDate: optionalDateSchema,
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2, "Task title is required.").max(200).optional(),
  notes: z.string().trim().max(2000).optional(),
  projectId: z.string().uuid("Invalid project.").nullable().optional().or(z.literal("")),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  dueDate: optionalDateSchema,
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(100),
  workspaceName: z.string().trim().min(2, "Workspace name must be at least 2 characters.").max(80),
  jobTitle: z.string().trim().min(1, "Role title is required.").max(80),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required.").max(200),
  newPassword: z.string().min(8, "New password must be at least 8 characters.").max(200),
});

export const uuidParamSchema = z.string().uuid("Invalid identifier.");

export function firstZodError(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Please check your input and try again.";
}
