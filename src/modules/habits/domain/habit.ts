import { z } from "zod";
import { addDays, dateRange, startOfWeek, type IsoDate } from "@/core/dates";
import { entityBase, nullableString } from "@/core/entity";
import type { CrudRepository } from "@/core/repository";
import { fd } from "@/core/validation";

/**
 * A habit may be linked to an activity source: logging that activity checks the habit off for
 * the day (no double entry). `learning_track` needs the track id; `sport` with a null id means
 * any sport. Manual check-ins keep working for every habit.
 */
export const habitLinkTypes = ["none", "learning_track", "sport"] as const;
export type HabitLinkType = (typeof habitLinkTypes)[number];

export const habitSchema = z.object({
  ...entityBase,
  name: z.string(),
  icon: z.string(),
  color: z.string(),
  targetPerWeek: z.number().int(),
  archived: z.boolean(),
  sortOrder: z.number().int(),
  // Defaults keep rows readable before migration 0013 adds the columns.
  linkType: z.enum(habitLinkTypes).default("none"),
  linkId: z.string().uuid().nullable().default(null),
});
export type Habit = z.output<typeof habitSchema>;

/** The form sends one select value: "none", "learning_track:<id>", "sport:" (any) or "sport:<id>". */
export function parseHabitLink(value: unknown): { linkType: HabitLinkType; linkId: string | null } | null {
  const raw = typeof value === "string" ? value.trim() : "";
  if (raw === "" || raw === "none") return { linkType: "none", linkId: null };
  const [type, id = ""] = raw.split(":");
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (type === "learning_track" && uuid.test(id)) return { linkType: "learning_track", linkId: id };
  if (type === "sport" && (id === "" || uuid.test(id))) return { linkType: "sport", linkId: id || null };
  return null;
}

export const habitLinkValue = (h: Pick<Habit, "linkType" | "linkId">): string =>
  h.linkType === "none" ? "none" : `${h.linkType}:${h.linkId ?? ""}`;

export const habitInputSchema = z
  .object({
    name: fd.text(80),
    icon: fd.text(8),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    targetPerWeek: fd.int(1, 7),
    archived: fd.checkbox(),
    sortOrder: fd.int(0, 9999).default(0),
    link: z.unknown().optional(),
  })
  .transform((v, ctx) => {
    const link = parseHabitLink(v.link);
    if (!link) {
      ctx.addIssue({ code: "custom", path: ["link"], message: "Invalid link" });
      return z.NEVER;
    }
    const { link: _link, ...rest } = v;
    return { ...rest, ...link };
  });
export type HabitInput = z.output<typeof habitInputSchema>;

/** One day of logged activity from a source a habit can be linked to. */
export interface LinkedActivity {
  source: "learning_track" | "sport";
  /** Track id or sport id. */
  refId: string;
  date: IsoDate;
  minutes: number;
  /** Track or sport name, for "From IELTS study · 45 min". */
  label: string;
}

/** Reads study sessions and sport sessions in a date range (port). */
export interface LinkedActivityReader {
  between(from: IsoDate, to: IsoDate): Promise<LinkedActivity[]>;
}

export function activityMatches(habit: Pick<Habit, "linkType" | "linkId">, a: LinkedActivity): boolean {
  if (habit.linkType === "learning_track") return a.source === "learning_track" && a.refId === habit.linkId;
  if (habit.linkType === "sport") return a.source === "sport" && (habit.linkId === null || a.refId === habit.linkId);
  return false;
}

/** Linked activity per day for one habit: total minutes and the names involved. */
export function linkedDays(habit: Pick<Habit, "linkType" | "linkId">, activity: readonly LinkedActivity[]): Map<IsoDate, { minutes: number; labels: string[] }> {
  const days = new Map<IsoDate, { minutes: number; labels: string[] }>();
  for (const a of activity) {
    if (!activityMatches(habit, a)) continue;
    const day = days.get(a.date) ?? { minutes: 0, labels: [] };
    day.minutes += a.minutes;
    if (!day.labels.includes(a.label)) day.labels.push(a.label);
    days.set(a.date, day);
  }
  return days;
}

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

/**
 * State of one habit on one day. `manual`: checked by hand; `auto`: done because of linked
 * activity (study/sport session) that day. A day can be both.
 */
export interface HabitDay {
  date: IsoDate;
  done: boolean;
  manual: boolean;
  auto: { minutes: number; labels: string[] } | null;
}

export interface HabitSummary {
  habit: Habit;
  current: number;
  longest: number;
  rate30: number;
  thisWeek: number;
  doneToday: boolean;
  today: HabitDay;
  last7: HabitDay[];
}

/** All days the habit counts as done: manual check-ins plus days with linked activity. */
export function habitDoneDates(habit: Habit, logs: readonly HabitLog[], activity: readonly LinkedActivity[] = []): IsoDate[] {
  const manual = logs.filter((l) => l.habitId === habit.id).map((l) => l.loggedOn);
  return [...new Set([...manual, ...linkedDays(habit, activity).keys()])];
}

export function summarizeHabit(habit: Habit, logs: readonly HabitLog[], today: IsoDate, activity: readonly LinkedActivity[] = []): HabitSummary {
  const manual = new Set(logs.filter((l) => l.habitId === habit.id).map((l) => l.loggedOn));
  const linked = linkedDays(habit, activity);
  const dates = habitDoneDates(habit, logs, activity);
  const day = (date: IsoDate): HabitDay => {
    const auto = linked.get(date) ?? null;
    return { date, done: manual.has(date) || auto !== null, manual: manual.has(date), auto };
  };
  return {
    habit,
    current: currentStreak(dates, today),
    longest: longestStreak(dates),
    rate30: completionRate(dates, addDays(today, -29), today, habit.targetPerWeek),
    thisWeek: checkInsThisWeek(dates, today),
    doneToday: day(today).done,
    today: day(today),
    last7: dateRange(addDays(today, -6), today).map(day),
  };
}
