import { describe, expect, it } from "vitest";
import { addDays, aggregateByBucket, dailySeries, diffDays, startOfMonth, startOfWeek, toIsoDate } from "./dates";
import { localized } from "./localized";
import { readingTime, slugify, stripHtml, formatMinutes, percent } from "./utils";
import { fd, formDataToObject } from "./validation";

describe("slugify", () => {
  it("strips Vietnamese diacritics", () => expect(slugify("Hành trình học IELTS 7.5 – Đặc biệt")).toBe("hanh-trinh-hoc-ielts-7-5-dac-biet"));
  it("trims separators and respects max length", () => expect(slugify("  --Hello World--  ", 5)).toBe("hello"));
  it("returns empty for symbols only", () => expect(slugify("!!!")).toBe(""));
});

describe("text helpers", () => {
  it("stripHtml removes tags, scripts and entities", () => expect(stripHtml("<p>A&nbsp;<b>b</b></p><script>x()</script>")).toBe("A b"));
  it("readingTime has a 1 minute floor and counts CJK", () => {
    expect(readingTime("short")).toBe(1);
    expect(readingTime("word ".repeat(660))).toBe(3);
    expect(readingTime("学".repeat(1200))).toBe(3);
  });
  it("formatMinutes", () => {
    expect(formatMinutes(45)).toBe("45m");
    expect(formatMinutes(120)).toBe("2h");
    expect(formatMinutes(135)).toBe("2h 15m");
  });
  it("percent clamps and guards zero", () => {
    expect(percent(5, 0)).toBe(0);
    expect(percent(15, 10)).toBe(100);
  });
});

describe("dates", () => {
  it("startOfWeek is Monday", () => {
    expect(startOfWeek("2026-11-28")).toBe("2026-11-23"); // Saturday → Monday
    expect(startOfWeek("2026-11-29")).toBe("2026-11-23"); // Sunday
    expect(startOfWeek("2026-11-23")).toBe("2026-11-23");
  });
  it("month and arithmetic", () => {
    expect(startOfMonth("2026-02-17")).toBe("2026-02-01");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(diffDays("2026-03-01", "2026-02-01")).toBe(28);
  });
  it("toIsoDate honours timezone", () => {
    expect(toIsoDate(new Date("2026-11-27T20:00:00Z"), "Asia/Ho_Chi_Minh")).toBe("2026-11-28");
    expect(toIsoDate(new Date("2026-11-27T20:00:00Z"), "UTC")).toBe("2026-11-27");
  });
  it("aggregates and densifies", () => {
    const logs = [{ d: "2026-11-23", m: 30 }, { d: "2026-11-24", m: 20 }, { d: "2026-11-30", m: 10 }];
    expect(aggregateByBucket(logs, (l) => l.d, (l) => l.m, "week")).toEqual([{ bucket: "2026-11-23", value: 50 }, { bucket: "2026-11-30", value: 10 }]);
    expect(dailySeries(logs, (l) => l.d, (l) => l.m, "2026-11-23", "2026-11-25").map((x) => x.value)).toEqual([30, 20, 0]);
  });
});

describe("localized", () => {
  const e = { title: "Graduated", titleVi: "Tốt nghiệp", description: "Done", descriptionVi: "" };
  it("uses the translation when present", () => expect(localized(e, "title", "vi")).toBe("Tốt nghiệp"));
  it("falls back to English when empty", () => expect(localized(e, "description", "vi")).toBe("Done"));
  it("uses English for en", () => expect(localized(e, "title", "en")).toBe("Graduated"));
});

describe("form coercion", () => {
  it("handles empty strings, checkboxes and tags", () => {
    const form = new FormData();
    form.set("n", "");
    form.set("c", "on");
    form.set("tags", "AI, ai , Productivity,");
    const raw = formDataToObject(form);
    expect(fd.optionalInt().parse(raw.n)).toBeNull();
    expect(fd.checkbox().parse(raw.c)).toBe(true);
    expect(fd.checkbox().parse(undefined)).toBe(false);
    expect(fd.tags().parse(raw.tags)).toEqual(["ai", "productivity"]);
  });
  it("dateTime normalises to ISO", () => expect(fd.dateTime().parse("2026-11-28T10:00:00+07:00")).toBe("2026-11-28T03:00:00.000Z"));
});
