import { z } from "zod";
import { toIsoDate, type IsoDate } from "@/core/dates";
import { entityBase, nullableString } from "@/core/entity";
import type { CrudRepository } from "@/core/repository";
import { fd } from "@/core/validation";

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
});
export type CalendarEvent = z.infer<typeof calendarEventSchema>;

export const calendarEventInputSchema = z
  .object({
    title: fd.text(200),
    description: fd.optionalText(3000),
    category: z.enum(eventCategories),
    priority: z.enum(eventPriorities),
    startAt: fd.dateTime(),
    endAt: fd.dateTime(),
    allDay: fd.checkbox(),
  })
  .refine((e) => e.endAt >= e.startAt, { path: ["endAt"], message: "End must be after start" });
export type CalendarEventInput = z.infer<typeof calendarEventInputSchema>;

export const moveEventSchema = z
  .object({ id: z.string().uuid(), startAt: z.string().datetime({ offset: true }), endAt: z.string().datetime({ offset: true }) })
  .refine((e) => e.endAt >= e.startAt, { message: "End must be after start" });

export type CalendarEventRepository = CrudRepository<CalendarEvent, Partial<CalendarEventInput>>;

// ───────────────────────────── Domain rules ─────────────────────────────

export const durationMinutes = (e: Pick<CalendarEvent, "startAt" | "endAt">) =>
  Math.max(0, Math.round((Date.parse(e.endAt) - Date.parse(e.startAt)) / 60_000));

/** Events overlapping a calendar day in the given timezone, sorted by start. */
export function agendaFor(events: readonly CalendarEvent[], day: IsoDate, timeZone: string): CalendarEvent[] {
  return events
    .filter((e) => {
      const start = toIsoDate(new Date(e.startAt), timeZone);
      const end = toIsoDate(new Date(e.endAt), timeZone);
      return start <= day && end >= day;
    })
    .sort((a, b) => a.startAt.localeCompare(b.startAt));
}

export function upcoming(events: readonly CalendarEvent[], now: Date, limit = 5): CalendarEvent[] {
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
