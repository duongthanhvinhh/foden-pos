import { z } from "zod";
import { addDays, localTimeOf, startOfWeek, toIsoDate, weekdayOf, zonedToUtc, type IsoDate } from "@/core/dates";

/**
 * Repeat rules, a practical subset of RFC 5545 RRULE: FREQ, INTERVAL, BYDAY (weekly), UNTIL, COUNT.
 * Occurrences keep the series' wall-clock time in the owner's timezone (07:00 stays 07:00).
 */
export const recurrenceFreqs = ["daily", "weekly", "monthly", "yearly"] as const;
export type RecurrenceFreq = (typeof recurrenceFreqs)[number];

export const recurrenceSchema = z.object({
  freq: z.enum(recurrenceFreqs),
  interval: z.number().int().min(1).max(99).default(1),
  /** Weekly only. 0 = Monday … 6 = Sunday. Defaults to the weekday of the first occurrence. */
  byWeekday: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  /** Last day (inclusive, owner's timezone) an occurrence may start on. */
  until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  /** Total number of occurrences, deleted ones included (as in RRULE COUNT). */
  count: z.number().int().min(1).max(999).optional(),
});
export type Recurrence = z.infer<typeof recurrenceSchema>;

export interface SeriesShape {
  startAt: string;
  endAt: string;
  recurrence: Recurrence;
  excludedStarts?: readonly string[];
}

export interface Occurrence {
  start: Date;
  end: Date;
}

const MAX_ITERATIONS = 20_000;

function addMonths(date: IsoDate, months: number): IsoDate | null {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const total = y * 12 + (m - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // Like Google Calendar: the 31st repeats only in months that have one.
  if (d > days) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Candidate start dates (owner's timezone) in order, before UNTIL/COUNT are applied. */
function* candidateDates(first: IsoDate, rule: Recurrence): Generator<IsoDate> {
  const interval = rule.interval ?? 1;
  switch (rule.freq) {
    case "daily":
      for (let d = first; ; d = addDays(d, interval)) yield d;
    case "weekly": {
      const days = [...new Set(rule.byWeekday?.length ? rule.byWeekday : [weekdayOf(first)])].sort((a, b) => a - b);
      for (let week = startOfWeek(first); ; week = addDays(week, 7 * interval)) {
        for (const wd of days) {
          const d = addDays(week, wd);
          if (d >= first) yield d;
        }
      }
    }
    case "monthly":
      for (let k = 0; ; k += interval) {
        const d = addMonths(first, k);
        if (d) yield d;
      }
    case "yearly":
      for (let k = 0; ; k += 12 * interval) {
        const d = addMonths(first, k);
        if (d) yield d;
      }
  }
}

/** Every occurrence start in order (deleted ones included), honouring UNTIL and COUNT. */
export function* occurrenceStarts(series: Pick<SeriesShape, "startAt" | "recurrence">, timeZone: string): Generator<Date> {
  const startDate = new Date(series.startAt);
  const first = toIsoDate(startDate, timeZone);
  const time = localTimeOf(startDate, timeZone);
  const { until, count } = series.recurrence;
  let n = 0;
  let i = 0;
  for (const day of candidateDates(first, series.recurrence)) {
    if (++i > MAX_ITERATIONS) return;
    if (until && day > until) return;
    if (count && n >= count) return;
    n += 1;
    yield zonedToUtc(day, time, timeZone);
  }
}

/** Occurrences overlapping [from, to], deleted ones removed. */
export function expandSeries(series: SeriesShape, from: Date, to: Date, timeZone: string): Occurrence[] {
  const duration = Date.parse(series.endAt) - Date.parse(series.startAt);
  const excluded = new Set((series.excludedStarts ?? []).map((s) => Date.parse(s)));
  const out: Occurrence[] = [];
  for (const start of occurrenceStarts(series, timeZone)) {
    if (start > to) break;
    const end = new Date(start.getTime() + duration);
    if (end < from || excluded.has(start.getTime())) continue;
    out.push({ start, end });
  }
  return out;
}

/** End of the last occurrence, or null when the series repeats forever. */
export function seriesEndAt(series: Pick<SeriesShape, "startAt" | "endAt" | "recurrence">, timeZone: string): string | null {
  const { until, count } = series.recurrence;
  if (!until && !count) return null;
  const duration = Date.parse(series.endAt) - Date.parse(series.startAt);
  let last: Date | null = null;
  for (const start of occurrenceStarts(series, timeZone)) last = start;
  return new Date((last ?? new Date(series.startAt)).getTime() + duration).toISOString();
}

/** Number of occurrences that start before `before` (used when splitting a COUNT-limited series). */
export function countBefore(series: Pick<SeriesShape, "startAt" | "recurrence">, before: Date, timeZone: string): number {
  let n = 0;
  for (const start of occurrenceStarts(series, timeZone)) {
    if (start >= before) break;
    n += 1;
  }
  return n;
}

export const sameInstant = (a: string | Date, b: string | Date) => new Date(a).getTime() === new Date(b).getTime();
