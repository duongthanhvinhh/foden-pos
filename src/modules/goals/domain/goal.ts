import { z } from "zod";
import { diffDays, type IsoDate } from "@/core/dates";
import { entityBase, nullableString } from "@/core/entity";
import type { CrudRepository } from "@/core/repository";
import { clamp } from "@/core/utils";
import { fd } from "@/core/validation";

export const goalHorizons = ["short", "long"] as const;
export const goalStatuses = ["active", "completed", "archived"] as const;
export const priorities = ["low", "medium", "high"] as const;
export const goalCategories = ["career", "learning", "health", "finance", "personal", "relationships"] as const;

export const goalSchema = z.object({
  ...entityBase,
  title: z.string(),
  description: nullableString,
  horizon: z.enum(goalHorizons),
  category: z.string(),
  priority: z.enum(priorities),
  status: z.enum(goalStatuses),
  progress: z.number().int(),
  startDate: z.string(),
  targetDate: nullableString,
  completedAt: nullableString,
});
export type Goal = z.infer<typeof goalSchema>;

export const goalInputSchema = z
  .object({
    title: fd.text(200),
    description: fd.optionalText(3000),
    horizon: z.enum(goalHorizons),
    category: z.string().min(1).max(40),
    priority: z.enum(priorities),
    progress: fd.int(0, 100).default(0),
    startDate: fd.date(),
    targetDate: fd.optionalDate(),
  })
  .refine((g) => !g.targetDate || g.targetDate >= g.startDate, {
    path: ["targetDate"],
    message: "Target date must be after the start date",
  });
export type GoalInput = z.infer<typeof goalInputSchema>;

export const goalProgressSchema = z.object({
  ...entityBase,
  goalId: z.string().uuid(),
  value: z.number().int(),
  note: nullableString,
  recordedAt: z.string(),
});
export type GoalProgress = z.infer<typeof goalProgressSchema>;

export const goalProgressInputSchema = z.object({
  goalId: fd.uuid(),
  value: fd.int(0, 100),
  note: fd.optionalText(1000),
});
export type GoalProgressInput = z.infer<typeof goalProgressInputSchema>;

export type GoalUpdate = Partial<GoalInput & Pick<Goal, "status" | "completedAt">>;
export type GoalRepository = CrudRepository<Goal, GoalInput | GoalUpdate>;
export type GoalProgressRepository = CrudRepository<GoalProgress, Omit<GoalProgressInput, never>>;

// ───────────────────────────── Domain rules ─────────────────────────────

/** Linear expected progress between start and target date; null without a deadline. */
export function expectedProgress(goal: Pick<Goal, "startDate" | "targetDate">, today: IsoDate): number | null {
  if (!goal.targetDate) return null;
  const total = diffDays(goal.targetDate, goal.startDate);
  if (total <= 0) return 100;
  return clamp(Math.round((diffDays(today, goal.startDate) / total) * 100), 0, 100);
}

export function isOverdue(goal: Pick<Goal, "status" | "targetDate" | "progress">, today: IsoDate): boolean {
  return goal.status === "active" && !!goal.targetDate && today > goal.targetDate && goal.progress < 100;
}

/** Behind schedule = overdue, or actual progress trails expected by more than `tolerance` points. */
export function isBehindSchedule(goal: Goal, today: IsoDate, tolerance = 10): boolean {
  if (goal.status !== "active") return false;
  if (isOverdue(goal, today)) return true;
  const expected = expectedProgress(goal, today);
  return expected !== null && goal.progress + tolerance < expected;
}

export function daysRemaining(goal: Pick<Goal, "targetDate">, today: IsoDate): number | null {
  return goal.targetDate ? diffDays(goal.targetDate, today) : null;
}

/** State transition for recording progress; reaching 100 completes the goal. */
export function applyProgress(goal: Goal, value: number, now: Date): GoalUpdate {
  const progress = clamp(Math.round(value), 0, 100);
  if (progress === 100) return { progress, status: "completed", completedAt: now.toISOString() };
  return { progress, status: goal.status === "completed" ? "active" : goal.status, completedAt: null };
}

export interface GoalStats {
  total: number;
  active: number;
  completed: number;
  archived: number;
  behind: number;
  averageProgress: number;
  completionRate: number;
}

export function goalStats(goals: readonly Goal[], today: IsoDate): GoalStats {
  const active = goals.filter((g) => g.status === "active");
  const completed = goals.filter((g) => g.status === "completed").length;
  const archived = goals.filter((g) => g.status === "archived").length;
  const considered = active.length + completed;
  return {
    total: goals.length,
    active: active.length,
    completed,
    archived,
    behind: active.filter((g) => isBehindSchedule(g, today)).length,
    averageProgress: active.length ? Math.round(active.reduce((s, g) => s + g.progress, 0) / active.length) : 0,
    completionRate: considered ? Math.round((completed / considered) * 100) : 0,
  };
}
