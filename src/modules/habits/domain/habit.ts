import { z } from "zod";
import { addDays, dateRange, startOfWeek, type IsoDate } from "@/core/dates";
import { entityBase, nullableString } from "@/core/entity";
import type { CrudRepository } from "@/core/repository";
import { fd } from "@/core/validation";

export const habitSchema = z.object({
  ...entityBase,
  name: z.string(),
  icon: z.string(),
  color: z.string(),
  targetPerWeek: z.number().int(),
  archived: z.boolean(),
  sortOrder: z.number().int(),
});
export type Habit = z.infer<typeof habitSchema>;

export const habitInputSchema = z.object({
  name: fd.text(80),
  icon: fd.text(8),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  targetPerWeek: fd.int(1, 7),
  archived: fd.checkbox(),
  sortOrder: fd.int(0, 9999).default(0),
});
export type HabitInput = z.infer<typeof habitInputSchema>;

export const habitLogSchema = z.object({
  ...entityBase,
  habitId: z.string().uuid(),
  loggedOn: z.string(),
  note: nullableString,
});
export type HabitLog = z.infer<typeof habitLogSchema>;

export const toggleHabitSchema = z.object({
  habitId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export type HabitRepository = CrudRepository<Habit, Partial<HabitInput>>;
export interface HabitLogRepository extends CrudRepository<HabitLog, { habitId: string; loggedOn: string; note?: string | null }> {
  findByHabitAndDate(habitId: string, date: IsoDate): Promise<HabitLog | null>;
}

// ───────────────────────────── Domain rules ─────────────────────────────

/**
 * Consecutive check-in days ending today. If today is not checked yet the
 * streak is still alive when yesterday was checked (the day isn't over).
 */
export function currentStreak(dates: Iterable<IsoDate>, today: IsoDate): number {
  const set = new Set(dates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function longestStreak(dates: Iterable<IsoDate>): number {
  const sorted = [...new Set(dates)].sort();
  let best = 0;
  let run = 0;
  let prev: IsoDate | null = null;
  for (const d of sorted) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** Share of days in [from, to] with a check-in, relative to the weekly target. */
export function completionRate(dates: Iterable<IsoDate>, from: IsoDate, to: IsoDate, targetPerWeek = 7): number {
  const days = dateRange(from, to);
  if (days.length === 0) return 0;
  const set = new Set(dates);
  const done = days.filter((d) => set.has(d)).length;
  const expected = (days.length / 7) * targetPerWeek;
  return Math.min(100, Math.round((done / expected) * 100));
}

export function checkInsThisWeek(dates: Iterable<IsoDate>, today: IsoDate): number {
  const weekStart = startOfWeek(today);
  return [...new Set(dates)].filter((d) => d >= weekStart && d <= today).length;
}

export interface HabitSummary {
  habit: Habit;
  current: number;
  longest: number;
  rate30: number;
  thisWeek: number;
  doneToday: boolean;
  last7: { date: IsoDate; done: boolean }[];
}

export function summarizeHabit(habit: Habit, logs: readonly HabitLog[], today: IsoDate): HabitSummary {
  const dates = logs.filter((l) => l.habitId === habit.id).map((l) => l.loggedOn);
  const set = new Set(dates);
  return {
    habit,
    current: currentStreak(dates, today),
    longest: longestStreak(dates),
    rate30: completionRate(dates, addDays(today, -29), today, habit.targetPerWeek),
    thisWeek: checkInsThisWeek(dates, today),
    doneToday: set.has(today),
    last7: dateRange(addDays(today, -6), today).map((date) => ({ date, done: set.has(date) })),
  };
}
