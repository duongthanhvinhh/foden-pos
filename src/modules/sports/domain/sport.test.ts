import { describe, expect, it } from "vitest";
import { ValidationError } from "@/core/errors";
import { metricTotals, pace, parseMetrics, sportStats, type SportMetric, type SportSession } from "./sport";

const base = { createdAt: "", updatedAt: "" };
const def = (key: string, dataType: SportMetric["dataType"]): SportMetric => ({ ...base, id: `00000000-0000-4000-8000-0000000000${key.length}`, sportId: "s", key, label: key, unit: null, dataType, sortOrder: 0 });
const session = (o: Partial<SportSession>): SportSession => ({ ...base, id: crypto.randomUUID(), sportId: "run", sessionDate: "2026-11-27", durationMinutes: 30, location: null, notes: null, metrics: {}, ...o });

describe("parseMetrics", () => {
  const defs = [def("distance", "number"), def("mvp", "boolean"), def("workout_type", "text")];
  it("coerces by data type and drops unknown keys", () =>
    expect(parseMetrics(defs, { distance: "5.2", mvp: "on", workout_type: " Push ", hack: "x" })).toEqual({ distance: 5.2, mvp: true, workout_type: "Push" }));
  it("rejects negative numbers", () => expect(() => parseMetrics(defs, { distance: "-1" })).toThrow(ValidationError));
  it("booleans default to false", () => expect(parseMetrics(defs, {})).toEqual({ mvp: false }));
});

describe("pace", () => {
  it("formats min/km", () => {
    expect(pace(5, 27.5)).toBe("5:30");
    expect(pace(10, 59.99)).toBe("6:00");
    expect(pace(0, 30)).toBeNull();
  });
});

describe("sportStats", () => {
  it("totals, week window and favourite", () => {
    const s = sportStats([session({}), session({ sessionDate: "2026-11-20" }), session({ sportId: "gym", durationMinutes: 90, sessionDate: "2026-11-24" })], "2026-11-28");
    expect(s).toMatchObject({ totalSessions: 3, totalMinutes: 150, weekSessions: 2, weekMinutes: 120, favoriteSportId: "run" });
  });
  it("metric totals sum numbers and booleans", () =>
    expect(metricTotals([session({ metrics: { goals: 2, mvp: true } }), session({ metrics: { goals: 1, mvp: false } })], [def("goals", "number"), def("mvp", "boolean")]).map((m) => m.total)).toEqual([3, 1]));
});
