import { describe, expect, it } from "vitest";
import { zonedToUtc } from "@/core/dates";
import { calendarEventInputSchema, repeatOptionOf } from "./event";
import { countBefore, expandSeries, seriesEndAt, type Recurrence } from "./recurrence";

const VN = "Asia/Ho_Chi_Minh";
const at = (iso: string) => new Date(iso);
/** Local "YYYY-MM-DD HH:MM" in VN for readable assertions. */
const vn = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: VN, dateStyle: "short", timeStyle: "short" }).format(d);
const series = (recurrence: Recurrence, excludedStarts: string[] = []) => ({
  // Mon 2026-11-30 07:00–07:30 in Vietnam
  startAt: "2026-11-30T00:00:00.000Z",
  endAt: "2026-11-30T00:30:00.000Z",
  recurrence,
  excludedStarts,
});

describe("zonedToUtc", () => {
  it("converts wall-clock time, including across DST", () => {
    expect(zonedToUtc("2026-11-30", "07:00", VN).toISOString()).toBe("2026-11-30T00:00:00.000Z");
    expect(zonedToUtc("2026-07-01", "09:00", "Europe/Berlin").toISOString()).toBe("2026-07-01T07:00:00.000Z");
    expect(zonedToUtc("2026-12-01", "09:00", "Europe/Berlin").toISOString()).toBe("2026-12-01T08:00:00.000Z");
  });
});

describe("expandSeries", () => {
  it("daily keeps the time of day and the duration", () => {
    const occ = expandSeries(series({ freq: "daily", interval: 1 }), at("2026-11-30T00:00:00Z"), at("2026-12-02T23:59:59Z"), VN);
    expect(occ.map((o) => vn(o.start))).toEqual(["2026-11-30 07:00", "2026-12-01 07:00", "2026-12-02 07:00"]);
    expect(occ[0]!.end.getTime() - occ[0]!.start.getTime()).toBe(30 * 60_000);
  });

  it("every 2 days", () => {
    const occ = expandSeries(series({ freq: "daily", interval: 2 }), at("2026-11-29T00:00:00Z"), at("2026-12-05T23:59:59Z"), VN);
    expect(occ.map((o) => vn(o.start).slice(0, 10))).toEqual(["2026-11-30", "2026-12-02", "2026-12-04"]);
  });

  it("weekdays skip the weekend", () => {
    const occ = expandSeries(series({ freq: "weekly", interval: 1, byWeekday: [0, 1, 2, 3, 4] }), at("2026-11-30T00:00:00Z"), at("2026-12-07T23:00:00Z"), VN);
    expect(occ.map((o) => vn(o.start).slice(0, 10))).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07"]);
  });

  it("weekly on chosen days, every other week", () => {
    const occ = expandSeries(series({ freq: "weekly", interval: 2, byWeekday: [0, 3] }), at("2026-11-30T00:00:00Z"), at("2026-12-20T00:00:00Z"), VN);
    expect(occ.map((o) => vn(o.start).slice(0, 10))).toEqual(["2026-11-30", "2026-12-03", "2026-12-14", "2026-12-17"]);
  });

  it("monthly on the 31st only in months that have one", () => {
    const s = { startAt: "2027-01-31T02:00:00.000Z", endAt: "2027-01-31T03:00:00.000Z", recurrence: { freq: "monthly", interval: 1 } as Recurrence };
    const occ = expandSeries(s, at("2027-01-01T00:00:00Z"), at("2027-05-31T23:00:00Z"), VN);
    expect(occ.map((o) => vn(o.start).slice(0, 10))).toEqual(["2027-01-31", "2027-03-31", "2027-05-31"]);
  });

  it("honours UNTIL, COUNT and deleted occurrences", () => {
    const window = [at("2026-11-01T00:00:00Z"), at("2027-01-01T00:00:00Z")] as const;
    expect(expandSeries(series({ freq: "daily", interval: 1, until: "2026-12-02" }), ...window, VN)).toHaveLength(3);
    expect(expandSeries(series({ freq: "daily", interval: 1, count: 5 }), ...window, VN)).toHaveLength(5);
    // COUNT includes deleted occurrences, as in RRULE.
    expect(expandSeries(series({ freq: "daily", interval: 1, count: 5 }, ["2026-12-01T00:00:00.000Z"]), ...window, VN)).toHaveLength(4);
  });

  it("includes an occurrence that started before the window but is still running", () => {
    const occ = expandSeries(series({ freq: "daily", interval: 1 }), at("2026-12-01T00:15:00Z"), at("2026-12-01T01:00:00Z"), VN);
    expect(occ.map((o) => vn(o.start))).toEqual(["2026-12-01 07:00"]);
  });
});

describe("seriesEndAt / countBefore", () => {
  it("is null for endless series and the last occurrence's end otherwise", () => {
    expect(seriesEndAt(series({ freq: "daily", interval: 1 }), VN)).toBeNull();
    expect(seriesEndAt(series({ freq: "daily", interval: 1, count: 3 }), VN)).toBe("2026-12-02T00:30:00.000Z");
    expect(seriesEndAt(series({ freq: "weekly", interval: 1, until: "2026-12-10" }), VN)).toBe("2026-12-07T00:30:00.000Z");
  });

  it("counts occurrences before a point", () => {
    expect(countBefore(series({ freq: "daily", interval: 1 }), at("2026-12-03T00:00:00Z"), VN)).toBe(3);
  });
});

describe("event form → repeat rule", () => {
  const base = { title: "Gym", category: "sport", priority: "medium", startAt: "2026-11-30T00:00:00.000Z", endAt: "2026-11-30T01:00:00.000Z" };

  it("maps presets and round-trips them", () => {
    const weekdays = calendarEventInputSchema.parse({ ...base, repeat: "weekdays" }).recurrence;
    expect(weekdays).toEqual({ freq: "weekly", interval: 1, byWeekday: [0, 1, 2, 3, 4] });
    expect(repeatOptionOf(weekdays)).toBe("weekdays");
    expect(calendarEventInputSchema.parse({ ...base }).recurrence).toBeNull();
    expect(calendarEventInputSchema.parse({ ...base, repeat: "weekly", weekdays: "3,1", interval: "2", ends: "count", count: "10" }).recurrence).toEqual({
      freq: "weekly",
      interval: 2,
      byWeekday: [1, 3],
      count: 10,
    });
  });

  it("requires the end value and an end date after the start", () => {
    expect(calendarEventInputSchema.safeParse({ ...base, repeat: "daily", ends: "until" }).success).toBe(false);
    expect(calendarEventInputSchema.safeParse({ ...base, repeat: "daily", ends: "until", until: "2026-11-01" }).success).toBe(false);
    expect(calendarEventInputSchema.parse({ ...base, repeat: "daily", ends: "until", until: "2026-12-31" }).recurrence).toEqual({ freq: "daily", interval: 1, until: "2026-12-31" });
  });
});
