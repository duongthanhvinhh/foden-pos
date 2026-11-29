import { z } from "zod";
import { toIsoDate, type IsoDate } from "@/core/dates";
import { entityBase, nullableString } from "@/core/entity";
import type { CrudRepository } from "@/core/repository";
import { fd } from "@/core/validation";
import { recurrenceSchema, type Recurrence } from "./recurrence";

export const eventCategories = ["work", "study", "sport", "personal", "health", "social", "other"] as const;
export type EventCategory = (typeof eventCategories)[number];
export const eventPriorities = ["low", "medium", "high"] as const;

export const calendarEventSchema = z.object({
  ...entityBase,
  title: z.string(),
  description: nullableString,
  category: z.enum(eventCategories),
  priority: z.enum(eventPriorities),
  startAt: z.string(),
  endAt: z.string(),
  allDay: z.boolean(),
  recurrence: recurrenceSchema.nullable().default(null),
  seriesEndAt: z.string().nullable().default(null),
  excludedStarts: z.array(z.string()).nullable().transform((v) => v ?? []).default([]),
  recurringEventId: z.string().uuid().nullable().default(null),
  originalStartAt: z.string().nullable().default(null),
});
export type CalendarEvent = z.infer<typeof calendarEventSchema>;

/**
 * What calendars, agendas and stats work with: a stored event, or one occurrence of a series.
 * `key` is unique per occurrence; `seriesId` + `occurrenceStart` identify the occurrence for edits.
 */
export type CalendarItem = CalendarEvent & {
  key: string;
  seriesId: string | null;
  occurrenceStart: string | null;
};

export const repeatOptions = ["none", "daily", "weekdays", "weekly", "monthly", "yearly"] as const;
export type RepeatOption = (typeof repeatOptions)[number];
export const repeatEnds = ["never", "until", "count"] as const;
export const editScopes = ["this", "following", "all"] as const;
export type EditScope = (typeof editScopes)[number];

const WEEKDAYS_MON_FRI = [0, 1, 2, 3, 4];

/** Form repeat fields → repeat rule (null = does not repeat). */
export function toRecurrence(r: {
  repeat: RepeatOption;
  interval?: number | null;
  weekdays?: readonly number[];
  ends?: (typeof repeatEnds)[number];
  until?: string | null;
  count?: number | null;
}): Recurrence | null {
  if (r.repeat === "none") return null;
  const freq = r.repeat === "weekdays" ? "weekly" : r.repeat;
  const byWeekday = r.repeat === "weekdays" ? WEEKDAYS_MON_FRI : r.repeat === "weekly" && r.weekdays?.length ? [...new Set(r.weekdays)].sort((a, b) => a - b) : undefined;
  return {
    freq,
    interval: r.repeat === "weekdays" ? 1 : (r.interval ?? 1),
    ...(byWeekday ? { byWeekday } : {}),
    ...(r.ends === "until" && r.until ? { until: r.until } : {}),
    ...(r.ends === "count" && r.count ? { count: r.count } : {}),
  };
}

/** Repeat rule → form preset (inverse of the transform above). */
export function repeatOptionOf(rule: Recurrence | null | undefined): RepeatOption {
  if (!rule) return "none";
  if (rule.freq === "weekly" && rule.interval === 1 && rule.byWeekday?.join() === WEEKDAYS_MON_FRI.join()) return "weekdays";
  return rule.freq;
}

export const calendarEventInputSchema = z
  .object({
    title: fd.text(200),
    description: fd.optionalText(3000),
    category: z.enum(eventCategories),
    priority: z.enum(eventPriorities),
    startAt: fd.dateTime(),
    endAt: fd.dateTime(),
    allDay: fd.checkbox(),
    // Repeat fields (see `repeatOptionOf` for the inverse mapping).
    repeat: z.enum(repeatOptions).default("none"),
    interval: fd.optionalInt(1, 99),
    weekdays: z.preprocess(
      (v) => (typeof v === "string" ? v.split(",").filter(Boolean).map(Number) : (v ?? [])),
      z.array(z.number().int().min(0).max(6)),
    ),
    ends: z.enum(repeatEnds).default("never"),
    until: fd.optionalDate(),
    count: fd.optionalInt(1, 999),
  })
  .superRefine((e, ctx) => {
    if (e.endAt < e.startAt) ctx.addIssue({ code: "custom", path: ["endAt"], message: "endAfterStart" });
    if (e.repeat === "none") return;
    if (e.ends === "until" && !e.until) ctx.addIssue({ code: "custom", path: ["until"], message: "required" });
    if (e.ends === "until" && e.until && e.until < e.startAt.slice(0, 10)) ctx.addIssue({ code: "custom", path: ["until"], message: "endAfterStart" });
    if (e.ends === "count" && !e.count) ctx.addIssue({ code: "custom", path: ["count"], message: "required" });
  })
  .transform(({ repeat, interval, weekdays, ends, until, count, ...event }) => ({ ...event, recurrence: toRecurrence({ repeat, interval, weekdays, ends, until, count }) }));
export type CalendarEventInput = z.infer<typeof calendarEventInputSchema>;

/** Which occurrence an edit targets and how far it reaches. */
export const eventTargetSchema = z.object({
  occurrenceStart: z.preprocess((v) => (v === "" ? undefined : v), z.string().datetime({ offset: true }).optional()),
  scope: z.preprocess((v) => (v === "" ? undefined : v), z.enum(editScopes).optional()),
});
export type EventTarget = { id: string } & z.infer<typeof eventTargetSchema>;

export const moveEventSchema = z
  .object({ id: z.string().uuid(), startAt: z.string().datetime({ offset: true }), endAt: z.string().datetime({ offset: true }) })
  .merge(eventTargetSchema)
  .refine((e) => e.endAt >= e.startAt, { path: ["endAt"], message: "endAfterStart" });

export const deleteEventSchema = z.object({ id: z.string().uuid() }).merge(eventTargetSchema);

/** Columns the app writes. */
export type CalendarEventWrite = Partial<
  Omit<CalendarEvent, "id" | "createdAt" | "updatedAt" | "userId" | "recurrence"> & { recurrence: Recurrence | null }
>;

export interface CalendarEventRepository extends CrudRepository<CalendarEvent, CalendarEventWrite> {
  /** Stored one-off events and single-occurrence changes starting in [from, to]. */
  listSingles(from: string, to: string): Promise<CalendarEvent[]>;
  /** Series that may have occurrences in [from, to]. */
  listSeries(from: string, to: string): Promise<CalendarEvent[]>;
  /** Single-occurrence changes belonging to these series. */
  listOverrides(seriesIds: readonly string[]): Promise<CalendarEvent[]>;
  /** Removes a series' single-occurrence changes for occurrences at or after `from` (all when omitted). */
  deleteOverrides(seriesId: string, from?: string): Promise<void>;
}

// ───────────────────────────── Domain rules ─────────────────────────────

export const durationMinutes = (e: Pick<CalendarEvent, "startAt" | "endAt">) =>
  Math.max(0, Math.round((Date.parse(e.endAt) - Date.parse(e.startAt)) / 60_000));

/** Events overlapping a calendar day in the given timezone, sorted by start. */
export function agendaFor<T extends CalendarEvent>(events: readonly T[], day: IsoDate, timeZone: string): T[] {
  return events
    .filter((e) => {
      const start = toIsoDate(new Date(e.startAt), timeZone);
      const end = toIsoDate(new Date(e.endAt), timeZone);
      return start <= day && end >= day;
    })
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
}

export function upcoming<T extends CalendarEvent>(events: readonly T[], now: Date, limit = 5): T[] {
  const iso = now.toISOString();
  return events
    .filter((e) => e.startAt > iso)
    .sort((a, b) => a.startAt.localeCompare(b.startAt))
    .slice(0, limit);
}

export interface CalendarStats {
  total: number;
  totalMinutes: number;
  byCategory: { category: EventCategory; count: number; minutes: number }[];
  highPriority: number;
}

export function calendarStats(events: readonly CalendarEvent[]): CalendarStats {
  const map = new Map<EventCategory, { count: number; minutes: number }>();
  for (const e of events) {
    const entry = map.get(e.category) ?? { count: 0, minutes: 0 };
    entry.count += 1;
    entry.minutes += e.allDay ? 0 : durationMinutes(e);
    map.set(e.category, entry);
  }
  return {
    total: events.length,
    totalMinutes: [...map.values()].reduce((s, v) => s + v.minutes, 0),
    byCategory: [...map.entries()].map(([category, v]) => ({ category, ...v })).sort((a, b) => b.count - a.count),
    highPriority: events.filter((e) => e.priority === "high").length,
  };
}
