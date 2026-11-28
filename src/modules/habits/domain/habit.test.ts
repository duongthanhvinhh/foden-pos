import { describe, expect, it } from "vitest";
import { checkInsThisWeek, completionRate, currentStreak, longestStreak } from "./habit";

describe("streaks", () => {
  const dates = ["2026-11-20", "2026-11-21", "2026-11-22", "2026-11-25", "2026-11-26", "2026-11-27"];
  it("current streak continues through yesterday when today is pending", () => expect(currentStreak(dates, "2026-11-28")).toBe(3));
  it("current streak counts today", () => expect(currentStreak([...dates, "2026-11-28"], "2026-11-28")).toBe(4));
  it("breaks after a missed day", () => expect(currentStreak(dates, "2026-11-29")).toBe(0));
  it("longest streak ignores duplicates and order", () => expect(longestStreak([...dates].reverse().concat("2026-11-21"))).toBe(3));
  it("empty", () => {
    expect(currentStreak([], "2026-11-28")).toBe(0);
    expect(longestStreak([])).toBe(0);
  });
});

describe("completion", () => {
  it("rate vs daily target", () => expect(completionRate(["2026-11-01", "2026-11-02"], "2026-11-01", "2026-11-04")).toBe(50));
  it("rate vs weekly target is capped at 100", () => expect(completionRate(["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"], "2026-11-02", "2026-11-08", 3)).toBe(100));
  it("this week", () => expect(checkInsThisWeek(["2026-11-22", "2026-11-23", "2026-11-25"], "2026-11-28")).toBe(2));
});
